// Tucked away on your land (free and at once, owner 2026-12-11) and moving from the mibi manager (the manager's design): the rules in state.mjs.   node --test prototypes/station/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
// a Station of n adult Loikas in room 0 (more than eight fill the next rooms), the given rooms bought and the Energy held
function world(n = 3, { rooms = 2, e = 20, turn = 5 } = {}) {
  const st = S.freshSt("w1", turn, 1000); S.normalize(st); st.rooms = rooms; st.e = e; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, n, settings); for (const m of st.mibis) m.born = turn - 4;
  return st;
}
const docked = { carried: [] };

test("tuck away: the place frees at once, nothing is spent, the land gains one and the clocks stop", () => {
  const st = world(3), m = st.mibis[0], [room, slot] = [m.room, m.slot], e0 = st.e;
  const r = S.tuckAway(st, docked, m, Date.UTC(2026, 9, 29));
  assert.equal(r.ok, true); assert.equal(st.e, e0, "free"); assert.deepEqual([m.room, m.slot], [null, null]); assert.equal(S.inStore(m), true);
  assert.deepEqual(S.tuckedAway(st).map((x) => x.id), [m.id]);
  assert.equal(S.inRoom(st, room).some((x) => x.id === m.id), false, "not in any room");
  assert.deepEqual(S.freePlace(st, settings, room), { room, slot }, "its place is free at once");
  assert.equal(S.homeMibis(st, docked).includes(m), false, "not at home: not drawn in a room, the rail, Home or Idle");
  const stage = S.mibiStage(st, m, settings); st.turn += 40;
  assert.equal(S.mibiStage(st, m, settings), stage, "it does not age: still an adult 40 turns on");
  assert.equal(S.stageTurn(st, m), 5, "its clocks read the turn it went away at");
});
test("tuck away is refused with its reason: a traveller, the last at home, one already on the land", () => {
  { const st = world(3), m = st.mibis[0], sv = { carried: [m.id] }; assert.equal(S.tuckAway(st, sv, m).key, "carried"); assert.equal(m.room, 0); }
  { const st = world(3), m = st.mibis[0], sv = { carried: [] }; st.carryReqs = [{ seq: 1, op: "add", id: m.id }]; st.carrySeq = 1; assert.equal(S.tuckBlock(st, sv, m).key, "carried", "a request to go counts as on the Companion"); }
  { const st = world(1), m = st.mibis[0]; assert.equal(S.tuckBlock(st, docked, m).key, "last"); assert.equal(S.tuckAway(st, docked, m).ok, false); }
  { const st = world(2), [a, b] = st.mibis, sv = { carried: [b.id] }; assert.equal(S.tuckBlock(st, sv, a).key, "last", "the other is carried: the last present at home stays"); }
  { const st = world(3, { e: 0 }), m = st.mibis[0]; assert.equal(S.tuckBlock(st, docked, m), null, "no Energy needed"); S.tuckAway(st, docked, m); assert.equal(S.tuckBlock(st, docked, m).key, "tucked"); }
});
test("bring back: a free place, free and at once; the clocks restart from the stored values", () => {
  const st = world(3), m = st.mibis[0], born0 = m.born;
  S.tuckAway(st, docked, m); st.turn = 9; const age0 = S.mibiStage(st, m, settings), e0 = st.e;
  assert.equal(S.mibiStage(st, m, settings), age0, "still stopped while on the land");
  const r = S.bringOut(st, docked, m, 1, settings);
  assert.equal(r.ok, true); assert.equal(st.e, e0, "free"); assert.deepEqual([m.room, m.slot], [1, 0]); assert.equal(m.tucked, undefined, "the record closes at once");
  assert.equal(S.inRoom(st, 1).some((x) => x.id === m.id), true);
  assert.equal(S.homeMibis(st, docked).includes(m), true, "at home at once");
  assert.equal(m.born, born0 + (9 - 5), "born moved on by the turns she was away (5 to 9)");
  assert.equal(S.stageTurn(st, m) - m.born, 5 - born0, "her age is the age she went away with");
  st.turn = 10; assert.equal(S.stageTurn(st, m) - m.born, 5 - born0 + 1, "and her clock runs again");
});
test("bring back needs a free place; the land has no limit: any number may be tucked away", () => {
  const st = world(16, { rooms: 2, e: 0 });
  for (const m of st.mibis.slice(0, 15)) assert.equal(S.tuckAway(st, docked, m).ok, true, "no limit on the land, no Energy");
  assert.equal(S.tuckedAway(st).length, 15); assert.equal(st.e, 0);
  const fill = world(16, { rooms: 2, e: 0 }), m = fill.mibis[0]; S.tuckAway(fill, docked, m); S.seedAdults(fill, "S01", 9, 1, settings);
  assert.equal(S.vivFull(fill, settings), true); assert.equal(S.bringOutBlock(fill, docked, m, null, settings).key, "noPlace"); assert.equal(S.bringOut(fill, docked, m, 0, settings).ok, false);
  const poor = world(3, { e: 0 }), q = poor.mibis[0]; S.tuckAway(poor, docked, q); assert.equal(S.bringOutBlock(poor, docked, q, 1, settings), null, "no Energy needed");
});
test("bonded, young, elder: each may be tucked away and keeps what it is; a bond is never lost", () => {
  const st = world(4), [a, b, c] = st.mibis;
  a.bonded = true; a.bondCare = 3; b.born = st.turn; c.grownTurn = st.turn - 30; c.elder = { turn: st.turn - 12, through: null, throughName: null };
  assert.equal(S.mibiStage(st, b, settings), "juvenile"); assert.equal(S.mibiStage(st, c, settings), "elder");
  for (const m of [a, b, c]) assert.equal(S.tuckAway(st, docked, m).ok, true);
  st.turn += 10; assert.equal(a.bonded, true); assert.equal(S.mibiStage(st, b, settings), "juvenile", "a young one stays young"); assert.equal(S.mibiStage(st, c, settings), "elder");
});
test("a mibi on the land cannot act: no cross, no Companion, no return", () => {
  const st = world(4), [a, b] = st.mibis; S.tuckAway(st, docked, a);
  assert.equal(S.pairBlock(st, docked, a, b, settings), "on your land"); assert.equal(S.carryAdd(st, docked, a).why, "tucked"); assert.match(S.returnMibiBlock(st, docked, a), /on your land/);
  assert.equal(S.crossPartners(st, docked, b, settings).find((p) => p.id === a.id)?.away, true, "listed dimmed, never picked");
});
test("the last mibi at home is refused by both Tuck away and Return, with the same reason", () => {
  const st = world(1), m = st.mibis[0];
  assert.equal(S.tuckBlock(st, docked, m).key, "last"); assert.equal(S.returnMibiBlock(st, docked, m), "your last mibi at home stays");
  assert.equal(S.returnMibi(st, docked, m, settings).ok, false); assert.equal(m.released, false);
  const two = world(2); assert.equal(S.returnMibiBlock(two, docked, two.mibis[0]), "", "with another at home it may go");
});
test("an older save has an empty land; nothing to migrate", () => {
  const st = world(3); for (const m of st.mibis) assert.equal(m.tucked, undefined);
  assert.deepEqual(S.tuckedAway(st), []); assert.equal(S.stageTurn(st, st.mibis[0]), st.turn);
});
test("the manager's moves: free and instant to a free place (the house rule); a swap between two rooms keeps both counts; never a traveller", () => {
  const st = world(9, { rooms: 2 }), a = st.mibis[0], b = st.mibis[8];
  assert.deepEqual([a.room, b.room], [0, 1]); const n0 = S.inRoom(st, 0).length, n1 = S.inRoom(st, 1).length;
  assert.equal(S.swapMibis(st, docked, a, b).ok, true); assert.deepEqual([a.room, b.room], [1, 0]);
  assert.deepEqual([S.inRoom(st, 0).length, S.inRoom(st, 1).length], [n0, n1], "both rooms keep their counts");
  assert.equal(S.swapBlock(st, docked, S.inRoom(st, 0)[0], S.inRoom(st, 0)[1]).key, "own", "two of one room: nothing to swap");
  const c = S.inRoom(st, 0)[1], sv = { carried: [c.id] }; assert.equal(S.swapMibis(st, sv, a, c).key, "carried");
  const d = S.inRoom(st, 0).find((x) => x !== c), r = S.moveMibi(st, d, 1, settings); assert.equal(r.ok, true); assert.equal(d.room, 1);
});
