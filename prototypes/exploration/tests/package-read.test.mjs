// The Companion plays from its region's package. A cell in the package is here at once (bakedGet, so placeHave); a cell of the region not yet in it is owed (packageOwes) and comes when its
// baker writes it (the poll reads it); a region with no package yet is open and owed, and this page makes it with the Station's baker.
//   node --test prototypes/exploration/tests/package-read.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { memKv, deflateCell, openPackage, putCell, putRegion, finishPackage, bytesOfCell, cellOfBytes } from "../src/store/package-store.mjs";
import { PLACES } from "./page-harness.mjs";
import { bakedCell, genWorld7, realm7 } from "../src/gen7/world7.mjs";
import { wantOf } from "../src/store/package-baker.mjs";

const asked = [];
globalThis.Worker = class { constructor() { asked.push("worker made"); } postMessage(m) { asked.push(m.op); } terminate() {} };
Object.defineProperty(globalThis, "navigator", { value: { locks: { request: (name, a, b) => (b || a)() } }, configurable: true });   // node has no Web Locks: one page here, so the lock is a plain call
const store = await import("../src/store/place-store.mjs");
const seed = 36, slot = [2, 2], v = 3, meta = { seed, slot, v, tag: "" }, REAL = new Map(), real = (c) => REAL.get(c) || (REAL.set(c, bakedCell(PLACES.ctx, seed, slot, c, v)), REAL.get(c));
const cellOf = (c) => bytesOfCell(seed, c, real(c).ir, real(c).place), expectOf = (c) => cellOfBytes(cellOf(c));   // a package cell is .mbplace bytes (baked-package-8)
const order = { cells: [89, 90, 73, 74, 75], floor: 3 };

test("a cell in the package is here on the first read; one not in it yet is owed, never asked of a worker, and arrives when the Station writes it", async (t) => {
  t.after(() => store.placesReset());
  store.placesOn(true);
  const kv = memKv(), h = await openPackage(kv, meta, order);
  for (const c of [89, 90, 73]) await putCell(h, c, await deflateCell(cellOf(c)), "sha" + c);
  await putRegion(h, [], []);
  assert.equal(store.packageState(seed, slot, v), "none", "before the page opens it");
  assert.equal(await store.packageUse(seed, slot, v, kv, 20), "part");
  assert.equal(store.packageState(seed, slot, v), "part");
  for (const c of [89, 90, 73]) assert.deepEqual(store.bakedGet(seed, slot, v, c), expectOf(c), `${c} is here on the first frame`);
  assert.equal(store.bakedGet(seed, slot, v, 74), null);
  assert.equal(store.packageOwes(seed, slot, v, 74), true, "74 is owed by the Station");
  assert.equal(store.packageOwes(seed, slot, v, 73), false);
  await store.readyPlaces(seed, slot, v, [73, 74, 75], { ctx: {}, first: true });
  assert.deepEqual(asked, [], "nothing is asked of a worker for a region with a package");
  let came = false; const w = store.bakedWhen(seed, slot, v, 74).then(() => { came = true; });
  await new Promise((r) => setTimeout(r, 60)); assert.equal(came, false, "a wait for an owed cell does not end on its own");
  await putCell(h, 74, await deflateCell(cellOf(74)), "sha74"); await putCell(h, 75, await deflateCell(cellOf(75)), "sha75");
  await w; assert.deepEqual(store.bakedGet(seed, slot, v, 74), expectOf(74), "74 came in from the package");
  await finishPackage(h);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(store.packageState(seed, slot, v), "whole");
  assert.equal(store.packageOwes(seed, slot, v, 75), false);
});

test("no package yet: the region is open and owed, and this page makes it with the Station's baker, on its own thread where it has no worker", async (t) => {
  t.after(() => store.placesReset());
  asked.length = 0;
  const kv = memKv(), sv = { seed: 7, here: "g1", tier: 1, biomeV: 3, regions: [{ id: "g1", seed: 7, gen: 7, slot: [2, 2], biome: "mixed" }] }, want = wantOf(sv);
  realm7(7); const start = genWorld7(7, [2, 2]).spawns[0];
  assert.equal(await store.packageUse(7, [2, 2], 3, kv, 0), "part", "open, nothing in it");
  assert.equal(store.packageOwes(7, [2, 2], 3, start), true, "its start is owed");
  let came = false; const w = store.bakedWhen(7, [2, 2], 3, start).then(() => { came = true; });
  await new Promise((r) => setTimeout(r, 30)); assert.equal(came, false, "the wait for it holds until it lands");
  const r = await store.packageMake(want, { ctx: PLACES.ctx }, { onPage: () => import("../src/worker.mjs"), limit: 3 });
  await w;
  assert.equal(r.header.done, 3); assert.equal(r.header.order[0], start, "the start is baked first");
  for (const c of r.header.order.slice(0, 3)) assert.deepEqual(store.bakedGet(7, [2, 2], 3, c), cellOfBytes(bytesOfCell(7, c, ...Object.values(bakedCell(PLACES.ctx, 7, [2, 2], c, 3)))), "cell " + c + " is read from the package, and is the cell the generator makes");
  assert.equal(store.packageState(7, [2, 2], 3), "part", "three cells of the region: not whole");
  assert.deepEqual(asked, [], "no worker was started: the work ran on this thread");
});

test("a package of another region or version is not this one's", async (t) => {
  t.after(() => store.placesReset());
  const kv = memKv(), h = await openPackage(kv, { ...meta, v: 9 }, order); await putCell(h, 73, await deflateCell(cellOf(73)), "s");
  assert.equal(await store.packageUse(seed, slot, v, kv, 0), "part", "this region's package is still to be made");
  assert.equal(store.bakedGet(seed, slot, v, 73), null);
});

test("baked-package-8: a package of format 1 (the object record) is another id and never read as bytes; a cell of the wrong seed or cell is not taken", async (t) => {
  t.after(() => store.placesReset());
  const { packageId, PACKAGE_FORMAT } = await import("../src/store/package-store.mjs"), kv = memKv();
  assert.equal(PACKAGE_FORMAT, 2); assert.match(packageId(meta), /^pkg7:f2\./, "the format is in the id");
  const oldId = packageId(meta).replace("pkg7:f2.", "pkg7:");   // what a format 1 package's id was: no format in it
  await kv.set(oldId + "#head", { format: 1, id: oldId, seed, slot, v, realmRev: 1, placeRev: 1, tag: "", order: [73], floor: 1, done: 1, whole: true, sha: { 73: "x" }, ms: {} });
  await kv.set(oldId + "#c73", { ir: { c: 73 }, place: { c: 73 } });
  store.placesOn(true);
  assert.equal(await store.packageUse(seed, slot, v, kv, 0), "part", "a format 1 package is not this page's package: its own is still to be made");
  assert.equal(store.bakedGet(seed, slot, v, 73), null);
  store.placesReset();
  // a format 2 header whose cell record is an object (never bytes) or the bytes of another cell is not read
  const h = await openPackage(kv, meta, order);
  await kv.set(packageId(meta) + "#c73", { ir: { c: 73 }, place: { c: 73 } });
  await putCell(h, 73, await deflateCell(cellOf(73)), "s73"); await kv.set(packageId(meta) + "#c73", { ir: { c: 73 }, place: { c: 73 } });
  await putCell(h, 74, await deflateCell(cellOf(73)), "s74");   // the bytes of cell 73 where cell 74 stands
  assert.equal(await store.packageUse(seed, slot, v, kv, 0), "part");
  assert.equal(store.bakedGet(seed, slot, v, 73), null, "an object record is not read");
  assert.equal(store.bakedGet(seed, slot, v, 74), null, "bytes of another cell are not read");
});
