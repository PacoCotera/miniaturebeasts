// Features of a room (S5 step 2): the wading pool in the Reeds room. The price is taken once, the clock runs on real time across a reload, the doing is written once and pays once, an old save loads.   node --test station/station/tests/features.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as F from "../src/features.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0), REEDS = 1;
function world({ e = 9 } = {}) {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 2; st.e = e; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, 2, settings); for (const m of st.mibis) m.born = 1;
  return st;
}
const reload = (st) => { const c = JSON.parse(JSON.stringify(st)); S.normalize(c); return c; };

test("the Reeds room has five spots, the two kinds of size, and every tap box is 48 tall and 8 clear of its neighbours", () => {
  const st = world(), spots = F.spotsOf(st, REEDS); assert.equal(spots.length, 5);
  assert.equal(F.spotsOf(st, 0).length, 0, "Roots has none yet");
  const boxes = spots.map((s) => { const w = F.SPEC.sizes[s.size].ring[0], h = Math.max(48, F.SPEC.sizes[s.size].ring[1]); return [s.x - w / 2, s.foot - h, s.x + w / 2, s.foot]; });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; assert.ok(a[2] + 8 <= b[0] || b[2] + 8 <= a[0] || a[3] + 8 <= b[1] || b[3] + 8 <= a[1], `spots ${i} and ${j} are 8 clear`); }
  assert.ok(spots.every((s) => s.x - F.SPEC.sizes[s.size].w / 2 >= 176 && s.x + F.SPEC.sizes[s.size].w / 2 <= 864), "every picture stands whole in the window");
  assert.ok(F.SPEC.sizes.back.w / F.SPEC.sizes.front.w > 0.69 && F.SPEC.sizes.back.w / F.SPEC.sizes.front.w < 0.71, "back ones about 0.7");
});
test("building takes the price once, starts the clock, fills the spot; the first feature ever takes 3 minutes, the next 30", () => {
  const st = world(), r = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(r.ok, true); assert.equal(st.e, 7, "2 Energy, once"); assert.equal(r.feature.minutes, 3);
  assert.equal(F.spotFree(st, REEDS, 0), false);
  const again = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 + 1 }); assert.equal(again.ok, false); assert.equal(again.key, "taken"); assert.equal(st.e, 7, "a refused build takes nothing");
  const second = F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "pool", now: T0 }); assert.equal(second.feature.minutes, 30); assert.equal(st.e, 5);
});
test("not enough Energy: refused with the short key and nothing is taken", () => {
  const st = world({ e: 1 }), r = F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(r.ok, false); assert.equal(r.key, "short"); assert.equal(st.e, 1); assert.equal(F.featuresOf(st).length, 0); assert.equal(st.featBuilt, 0);
});
test("the clock is the real time, across a reload; nothing waits on the game being open", () => {
  const st = world(); F.buildFeature(st, settings, { room: REEDS, spot: 1, kind: "pool", now: T0 }); F.buildFeature(st, settings, { room: REEDS, spot: 2, kind: "pool", now: T0 });   // the first takes 3, the second 30
  let c = reload(st); const [a, b] = F.featuresOf(c);
  assert.equal(F.minLeft(a, T0), 3); assert.equal(F.minLeft(a, T0 + 60000), 2); assert.equal(F.isDone(a, T0 + 179999), false); assert.equal(F.isDone(a, T0 + 180000), true);
  assert.equal(F.minLeft(b, T0 + 29 * 60000 + 1), 1); assert.equal(F.isDone(b, T0 + 30 * 60000), true);
  c = reload(c); assert.equal(F.featuresOf(c).length, 2, "a second reload keeps both"); assert.equal(c.e, st.e, "reloading takes nothing");
  assert.equal(F.minLeft(F.featuresOf(c)[0], T0 + 10 * 60000), 0, "done while the game was closed");
  assert.equal(F.isDone(a, 5), false, "an unset device clock reads as not done");
});
test("her doing is written once and pays once: the Loika's Efficiency, at its true place, with what was seen", () => {
  const st = world(), m = st.mibis[0], other = st.mibis[1], d0 = st.d;
  const first = F.seeAtFeature(st, m, "pool", T0);
  assert.equal(first.ok, true); assert.equal(first.msg, m.name + "'s page has a new line."); assert.equal(st.d, d0 + 1, "1 Data, as a first habit");
  const pg = S.pageOf(m), t = first.trait; assert.equal(t.id, "efficiency"); assert.equal(S.pageKnown(m, t), 1, "pinned: at its true place");
  assert.ok(S.pageRead(m).includes("stamina")); assert.equal(F.writtenOf(m, "efficiency"), "written: seen wading in the pool"); assert.equal(pg.written.efficiency, "seen wading in the pool");
  const again = F.seeAtFeature(st, m, "pool", T0 + 1000); assert.equal(again.ok, false); assert.equal(again.again, true); assert.equal(st.d, d0 + 1, "no second pay");
  const o = F.seeAtFeature(st, other, "pool", T0); assert.equal(o.ok, true, "another Loika learns her own"); assert.equal(st.d, d0 + 2);
  const c = reload(st); assert.equal(F.seeAtFeature(c, c.mibis[0], "pool", T0).ok, false, "who has been seen is in the save");
});
test("a kind with no doing at the pool does nothing yet", () => {
  const st = world(); S.seedAdults(st, "S03", 7, 1, settings); const m = st.mibis.find((x) => S.speciesOf(x) !== "S01"); if (!m) return;
  assert.equal(F.seeAtFeature(st, m, "pool", T0).ok, false);
});
test("who may wade: a Loika, at a done pool of her room, and nobody else; unseen, nothing is written", () => {
  const st = world(), m = st.mibis[0]; S.seedAdults(st, "S03", 7, 1, settings); const o = st.mibis.find((x) => S.speciesOf(x) !== "S01");
  assert.equal(F.canWade(st, m, REEDS, T0), false, "no pool");
  F.buildFeature(st, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 });
  assert.equal(F.canWade(st, m, REEDS, T0), false, "still building");
  assert.equal(F.canWade(st, m, REEDS, T0 + 4 * 60000), true, "done");
  assert.equal(F.canWade(st, m, 0, T0 + 4 * 60000), false, "another room's pool");
  if (o) assert.equal(F.canWade(st, o, REEDS, T0 + 4 * 60000), false, "another kind ignores it");
  assert.equal(F.footOf(m, "pool"), m.name + " \u00b7 wading in the pool"); if (o) assert.equal(F.footOf(o, "pool"), "");
  assert.equal(m.page?.written?.efficiency, undefined, "not seen: nothing written"); assert.deepEqual(m.featSeen ?? [], []);
});
test("an old save loads with no features and nothing else changed", () => {
  const st = world(); delete st.features; delete st.featBuilt; const c = JSON.parse(JSON.stringify(st)); S.normalize(c);
  assert.deepEqual(c.features, []); assert.equal(c.featBuilt, 0); assert.equal(c.e, st.e);
  assert.equal(F.buildFeature(c, settings, { room: REEDS, spot: 0, kind: "pool", now: T0 }).ok, true);
});
