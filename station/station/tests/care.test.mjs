// The care moment (S5 step 4): once between two expeditions, only at home, only a kind with a pose, one sample per finished moment, an old save loads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as F from "../src/features.mjs";
import * as C from "../src/care.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0), LATER = T0 + 4 * 60000, REEDS = 1;
// Reeds with a done pool: a Loika there is at home (reeds and shallow water).
function world() {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 2; st.e = 9; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, 2, settings); for (const m of st.mibis) { m.born = 1; m.room = REEDS; }
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  return st;
}
const reload = (st) => { const c = JSON.parse(JSON.stringify(st)); S.normalize(c); return c; };

test("a moment is offered once between two expeditions, and the next turn offers one again", () => {
  const st = world(), m = st.mibis[0];
  const one = C.offer(st, m, REEDS, "pool", null, LATER);
  assert.ok(one, "offered"); assert.equal(one.until - one.start, C.SPEC.showMs);
  assert.equal(C.offer(st, m, REEDS, "pool", null, LATER + 60000), null, "not twice in the same turn");
  st.turn += 1;
  assert.ok(C.offer(st, m, REEDS, "pool", null, LATER + 120000), "after the next expedition");
});
test("only at home: a room without her first two likes offers nothing", () => {
  const st = world(), m = st.mibis[0];
  assert.equal(C.canOffer(st, m, REEDS, null, T0), false, "the pool is still being built");
  assert.equal(C.canOffer(st, m, REEDS, null, LATER), true);
  m.room = 0; assert.equal(C.canOffer(st, m, 0, null, LATER), false, "a room with neither reeds nor water");
});
test("only a kind whose pose is in the game: no ring for a kind not named in care.json", () => {
  const st = world(); S.seedAdults(st, "S04", 9, 1, settings);
  const o = st.mibis.find((x) => S.speciesOf(x) === "S04"); if (!o) return;
  o.room = REEDS; assert.equal(C.hasCare(o), false); assert.equal(C.canOffer(st, o, REEDS, null, LATER), false);
});
test("one mibi in a room at a time", () => {
  const st = world(), [a, b] = st.mibis, on = C.offer(st, a, REEDS, "pool", null, LATER);
  assert.equal(C.canOffer(st, b, REEDS, on, LATER + 1000), false); assert.equal(C.canOffer(st, b, REEDS, null, LATER + 1000), true);
});
test("the moment ends by itself and nothing is lost: no sample, no count", () => {
  const st = world(), m = st.mibis[0], on = C.offer(st, m, REEDS, "pool", null, LATER);
  assert.equal(C.isOn(on, LATER + 19999), true); assert.equal(C.isOn(on, LATER + 20000), false);
  assert.equal(C.samplesOf(m).length, 0); assert.equal(C.pageSample(m), null);
});
test("a finished moment leaves ONE sample, once, with its line", () => {
  const st = world(), m = st.mibis[0], on = C.offer(st, m, REEDS, "pool", null, LATER);
  const r = C.finish(st, m, on, LATER + 9000); assert.equal(r.ok, true);
  assert.equal(C.finish(st, m, on, LATER + 9500).ok, false, "the same moment leaves no second"); assert.equal(C.samplesOf(m).length, 1);
  assert.equal(C.pageSample(m).line, `A tuft from ${m.name}, shaken dry at the pool`); assert.equal(C.pageSample(m).n, 1);
  const c = reload(st); assert.equal(C.pageSample(c.mibis[0]).n, 1, "kept in the save");
  assert.equal(C.canOffer(c, c.mibis[0], REEDS, null, LATER + 1), false, "no second moment this turn after reload");
});
test("the ring fills as she is stayed with, in four signed steps", () => {
  assert.equal(C.fillOf(null, 5), 0); assert.equal(C.fillOf(0, C.SPEC.holdMs / 2), 0.5); assert.equal(C.fillOf(0, 99999), 1);
  assert.deepEqual([0, 0.25, 0.5, 0.99, 1].map(C.stepOf), [0, 1, 2, 3, 3]);
});
test("an old save loads: no care, no samples, nothing changed", () => {
  const st = world(); delete st.mibis[0].care; delete st.mibis[0].samples; const c = reload(st), m = c.mibis[0];
  assert.equal(C.lastTurn(m), -1); assert.deepEqual(C.samplesOf(m), []); assert.equal(C.pageSample(m), null);
});
test("every kind switched on has its pose picture placed in the masters", () => {
  const index = JSON.parse(readFileSync(path.resolve(here, "../../ui/assets/masters/index.json"), "utf8")).masters;
  for (const [sp, k] of Object.entries(C.SPEC.kinds)) assert.ok(index[`mibi-adult-${sp}-${k.pose}-304x312`], `${sp} ${k.pose}`);
});
