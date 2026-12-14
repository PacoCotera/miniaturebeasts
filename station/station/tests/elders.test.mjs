// An elder is made by her family: the moment the young who makes the seventh generation below her grows up (owner 2026-11-19 20:5x: "7 generations. I like 7").
// Counted through either parent; once an elder, always one; old saves keep the elders the turn clock made.   node --test prototypes/station/tests/elders.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";

const settings = { ...S.DEFAULT_SETTINGS }, T0 = Date.UTC(2026, 9, 1, 15), NAMES = ["Wren", "Kenya", "Simba", "Arya", "Jax", "Churro", "Solovino", "Max", "Charlie", "Nina", "Wero"];
// A family: Wren and Kenya (ids 1, 2) and a line of young below them, each with a fresh mate from outside; every mibi grown unless `last` is left young.
function family({ last = "grown" } = {}) {
  const st = S.freshSt("w1", 3, T0); st.mibis = [];
  const add = (id, name, parents = null, grown = true) => st.mibis.push({ id, name, born: 0, grownTurn: grown ? 2 : null, ...(grown ? {} : { growAt: Date.now() + 3600000 }), parents: parents && parents.map((p) => ({ id: p, name: NAMES[p - 1] })), room: 0, slot: id, diary: [] });
  add(1, "Wren"); add(2, "Kenya");
  let mate = 20, prev = [1, 2];
  for (let gen = 1; gen <= 7; gen++) { const id = 10 + gen; add(id, NAMES[gen + 1], [prev[0], prev[1]], gen < 7 || last === "grown"); if (gen < 7) { add(mate, "Mate" + gen); prev = [id, mate++]; } }
  return st;
}
const byName = (st, n) => st.mibis.find((m) => m.name === n);

test("the seventh grown descendant turns both parents' lines up the tree", () => {
  const st = family(), turned = S.settleElders(st, settings, T0);
  assert.deepEqual(turned.map((m) => m.name).sort(), ["Kenya", "Wren"], "Wren and her mate; the six below are not deep enough");
  for (const n of ["Wren", "Kenya"]) { const m = byName(st, n); assert.equal(S.mibiStage(st, m, settings), "elder"); assert.equal(m.elder.throughName, "Charlie"); assert.equal(m.elder.through, 17); assert.equal(m.below, 7); assert.equal(m.elder.at, T0); }
  assert.equal(S.mibiStage(st, byName(st, "Simba"), settings), "adult", "her young is six deep");
  assert.equal(byName(st, "Simba").below, 6);
  assert.equal(S.generationsBelow(st, byName(st, "Wren"), settings), 7);
});
test("a mate from outside counts the line through the one young she shares: six deep is not seven", () => {
  const st = family(), mate = byName(st, "Mate1"); S.settleElders(st, settings, T0);
  assert.equal(mate.below, 6, "Mate1 is a parent of Arya, who has five below her"); assert.equal(mate.elder, undefined);
});
test("a pod, a bud or a young that has not grown up does not count", () => {
  const st = family({ last: "young" }); st.bud = { kind: "cross", parents: [{ id: 17 }, { id: 1 }] }; st.tray = [{ id: "p1", parents: [{ id: 1 }] }];
  assert.deepEqual(S.settleElders(st, settings, T0), [], "the seventh is still young");
  assert.equal(byName(st, "Wren").below, 6); assert.equal(S.generationsBelow(st, byName(st, "Wren"), settings), 6);
  byName(st, "Charlie").growAt = Date.now() - 1;   // she grows up
  assert.deepEqual(S.settleElders(st, settings, T0).map((m) => m.name).sort(), ["Kenya", "Wren"], "the moment she grows up");
});
test("it happens once: a second look turns nobody and writes no second line", () => {
  const st = family(); S.settleElders(st, settings, T0); const diary = byName(st, "Wren").diary.length, log = st.log.length;
  assert.deepEqual(S.settleElders(st, settings, T0 + 1000), []); assert.equal(byName(st, "Wren").diary.length, diary); assert.equal(st.log.length, log);
  assert.deepEqual(byName(st, "Wren").diary.map((e) => [e.kind, e.through, e.throughName]), [["elder", 17, "Charlie"]]);
  assert.match(st.log.at(-1), /Kenya is an elder now$/);
});
test("once an elder, always an elder: young let go or tucked away later take nothing from her", () => {
  const st = family(); S.settleElders(st, settings, T0);
  for (const id of [11, 12, 13]) { const m = S.mibiById(st, id); m.released = true; m.releasedAt = 5; }
  byName(st, "Max").tucked = { turn: 4 }; byName(st, "Max").room = null;
  S.settleElders(st, settings, T0 + 5000);
  for (const n of ["Wren", "Kenya"]) { const m = byName(st, n); assert.equal(S.mibiStage(st, m, settings), "elder"); assert.equal(m.below, 7, "the depth she reached is kept"); }
});
test("a young let go while still young never counts, even after her clock has passed", () => {
  const st = family({ last: "young" }), c = byName(st, "Charlie"); c.released = true; c.releasedYoung = true; c.growAt = Date.now() - 1;
  assert.deepEqual(S.settleElders(st, settings, T0), []);
});
test("a released parent in the line still carries the pedigree: the line runs through records of mibis let go", () => {
  const st = family(); byName(st, "Jax").released = true; byName(st, "Jax").releasedAt = 3;
  assert.deepEqual(S.settleElders(st, settings, T0).map((m) => m.name).sort(), ["Kenya", "Wren"]);
});
test("an adult on your land turns when her family at home reaches seven; a released mibi never does", () => {
  const st = family(); const w = byName(st, "Wren"); w.room = null; w.tucked = { turn: 3 };
  const turned = S.settleElders(st, settings, T0); assert.ok(turned.includes(w) && S.inStore(w));
  const st2 = family(); byName(st2, "Wren").released = true; assert.deepEqual(S.settleElders(st2, settings, T0).map((m) => m.name), ["Kenya"]);
});
test("nobody turns by turns passing: a hundred turns as an adult make no elder", () => {
  const st = family(); st.mibis = st.mibis.slice(0, 2); st.turn = 100;
  assert.deepEqual(S.settleElders(st, settings, T0), []); for (const m of st.mibis) assert.equal(S.mibiStage(st, m, settings), "adult");
  st.turn = 100000; assert.deepEqual(S.settleElders(st, settings, T0), []);
});
test("a young mibi is never made an elder, however deep the line below her", () => {
  const st = family(); const w = byName(st, "Wren"); w.grownTurn = null; w.growAt = Date.now() + 3600000;
  assert.deepEqual(S.settleElders(st, settings, T0).map((m) => m.name), ["Kenya"]);
});
test("old saves: an elder by the old turn clock stays an elder, with no day and no one through whom; an adult and a young one are not changed", () => {
  const st = family(); st.mibis = st.mibis.slice(0, 2); st.turn = 30; delete st.eldersByFamily;   // an old save holds no flag
  st.mibis[0].born = 0; st.mibis[1].born = 20; st.mibis[1].grownTurn = 22;   // Wren: adult since turn 2, an elder by the old clock at 18; Kenya: adult since 22
  st.mibis.push({ id: 3, name: "Bonded", born: 5, grownTurn: 6, parents: null, room: 0, slot: 3 }, { id: 4, name: "Little", born: 29, grownTurn: null, growAt: Date.now() + 3600000, parents: null, room: 0, slot: 4 });
  S.normalize(st, T0);
  assert.deepEqual([byName(st, "Wren").elder, byName(st, "Bonded").elder, byName(st, "Kenya").elder, byName(st, "Little").elder], [{ turn: 18, through: null, throughName: null }, { turn: 22, through: null, throughName: null }, undefined, undefined]);
  assert.equal(S.mibiStage(st, byName(st, "Wren"), settings), "elder"); assert.equal(S.mibiStage(st, byName(st, "Kenya"), settings), "adult");
  const again = structuredClone(st); S.normalize(again, T0 + 1); assert.deepEqual(again.mibis.map((m) => m.elder), st.mibis.map((m) => m.elder), "written once");
});
test("a new game never runs the old clock: an adult grown by care stays adult through 20 turns of load and save", () => {
  const st = oneStation("w9", 0, T0), at = { parents: null, room: 0 };
  st.mibis = [{ id: 1, name: "Wren", born: 0, grownTurn: 2, slot: 1, ...at }, { id: 2, name: "Seeded", born: 0, slot: 2, ...at }];
  for (let t = 1; t <= 20; t++) { st.turn = t; S.normalize(st, T0); }
  assert.deepEqual(st.mibis.map((m) => [m.elder, S.mibiStage(st, m, settings)]), [[undefined, "adult"], [undefined, "adult"]]);
});
test("an old save's 16-turn elder is kept once; a mibi who grows after that load is not turned by turns", () => {
  const st = family(); st.mibis = st.mibis.slice(0, 2); st.turn = 30; delete st.eldersByFamily;
  st.mibis[1].born = 20; st.mibis[1].grownTurn = 22;
  S.normalize(st, T0); assert.equal(st.eldersByFamily, true); assert.equal(byName(st, "Wren").elder.turn, 18);
  st.turn = 60; S.normalize(st, T0); assert.equal(byName(st, "Kenya").elder, undefined, "grown at 22, the clock is not read again");
});
