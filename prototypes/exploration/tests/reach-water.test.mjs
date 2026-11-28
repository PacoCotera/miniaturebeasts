// The water the reach names (lead 2026-11-28, on the owner's "water reveals just like any other terrain": one rule, no sea branch): the water beside a cell of the reach across a side that is no
// cliff, inside the range. The walk does not go on from it; water behind a cliff stays out, like the land behind one. The Call's circle next door is cut by the reach and this.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MW, MH, L, EDGE, edgeIndex } from "../src/logic/world.mjs";
import { reachCellsIn, reachWaterIn } from "../src/logic/map-rules.mjs";
import { bakeOrder, memKv, openPackage, putCell, finishPackage, readHeader } from "../src/store/package-store.mjs";

// a strip of the map: row 5 is meadow from x 2 to 5, water east of it (x 6, 7) and north of it (row 4), land again at x 8; a cliff stands between (3,5) and the water north of it
const at = (x, y) => y * MW + x;
function world() {
  const G = { land: new Uint8Array(MW * MH).fill(L.CLIFF), ford: new Uint8Array(MW * MH), island: new Uint8Array(MW * MH), edge: new Uint8Array(2 * MW * MH).fill(EDGE.OPEN) };
  for (let x = 2; x <= 5; x++) G.land[at(x, 5)] = L.MEADOW;
  for (let x = 2; x <= 7; x++) G.land[at(x, 4)] = L.WATER;
  G.land[at(6, 5)] = L.WATER; G.land[at(7, 5)] = L.WATER; G.land[at(8, 5)] = L.MEADOW;
  G.edge[edgeIndex(at(3, 5), "up")] = EDGE.CLIFF;
  return G;
}

test("the walk's reach is the cells he can step into: land only", () => {
  const G = world();
  assert.deepEqual(reachCellsIn(G, at(2, 5), 6).sort((a, b) => a - b), [at(2, 5), at(3, 5), at(4, 5), at(5, 5)]);
});

test("the water the reach names: beside its cells, across an open side only, and no further", () => {
  const G = world(), reach = reachCellsIn(G, at(2, 5), 6), w = new Set(reachWaterIn(G, reach, at(2, 5), 6));
  assert.ok(w.has(at(6, 5)), "the water east of the last meadow cell is named");
  assert.ok(w.has(at(2, 4)) && w.has(at(4, 4)) && w.has(at(5, 4)), "the water north of the walk is named");
  assert.ok(!w.has(at(3, 4)), "water behind a cliff is not named, like the land behind one");
  assert.ok(!w.has(at(7, 5)) && !w.has(at(6, 4)), "the walk does not go on from water: the water beyond it is not named");
  assert.ok(!w.has(at(8, 5)) && !w.has(at(5, 5)), "land is not in the list: its own cells are the reach's");
  assert.equal(new Set(reachWaterIn(G, reach, at(2, 5), 3)).has(at(6, 5)), false, "the Probe's range cuts water as it cuts land (x 6 is four cells from the start)");
  assert.deepEqual(reachWaterIn(G, reach.filter((c) => c !== at(5, 5)), at(2, 5), 6).includes(at(6, 5)), false, "a cell taken out of the reach names no water: the list is the one state");
});

// QA on live (verify-live-751): the sea cell east of his place was asked for and never made, because the Station's package listed only the cells he can walk into.
test("the package's order holds the water beside a place, in the floor when it is beside the reach; water that touches no place is not in it", () => {
  const G = world(), o = bakeOrder(G, { start: at(2, 5), tier: 2 }), floor = new Set(o.cells.slice(0, o.floor));
  assert.equal(o.cells[0], at(2, 5)); assert.deepEqual([...o.reach].sort((a, b) => a - b), [at(3, 5), at(4, 5), at(5, 5)]);
  for (const c of [at(6, 5), at(2, 4), at(3, 4), at(6, 4)]) assert.ok(floor.has(c), "water beside the reach is baked with the floor: " + c);
  assert.ok(o.cells.includes(at(7, 4)) && o.cells.includes(at(7, 5)), "water beside the far land is in the package too");
  G.land[at(12, 12)] = L.WATER;
  assert.equal(bakeOrder(G, { start: at(2, 5), tier: 2 }).cells.includes(at(12, 12)), false, "water that touches no place is not baked");
  assert.equal(new Set(o.cells).size, o.cells.length, "no cell twice");
});

// A browser that already holds this region's package, whole, baked before the water was in the order (every browser that played before this): the Station's next run takes the new order,
// keeps the cells it has and owes the water, so the package is not whole until the sea is in it.
test("a package made whole under the old order takes the new one: its cells stay, the water beside the places is owed", async () => {
  const G = world(), o = bakeOrder(G, { start: at(2, 5), tier: 2 }), old = o.cells.filter((c) => G.land[c] !== L.WATER), meta = { seed: 7, slot: [0, 0], v: 1 }, kv = memKv();
  const h0 = await openPackage(kv, meta, { cells: old, floor: 4 });
  for (const c of old) await putCell(h0, c, new Uint8Array([c & 255]), "sha" + c);
  assert.equal(await finishPackage(h0), true, "the case is reached: the old package is whole, with no water in it");
  const h = await openPackage(kv, meta, o), head = await readHeader(kv, h.id);
  assert.equal(head.whole, false, "it is not whole under the new order");
  assert.equal(head.done, old.length, "the cells it had are kept");
  assert.deepEqual(h.todo, o.cells.filter((c) => G.land[c] === L.WATER), "what is owed is the water, in the order's order");
  assert.ok(h.todo.indexOf(at(6, 5)) < o.floor, "the water beside the reach is owed first, with the floor");
});
