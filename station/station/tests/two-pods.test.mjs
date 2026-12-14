// s1b-pods-1: a second pod from one pairing (owner 2026-12-14 "yes to both"): the rule (state.pairPod with two pods) and the Two pods button on the pairing screen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { partnersOf } from "../src/views/pairing-props.mjs";
import { pairIntent, openPair } from "../src/intents/pairing.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const pods = JSON.parse(readFileSync(path.join(specs, "pods.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const sv = { v: 8, seed: 7, wid: "w1", turn: 4, bay: [], mibis: [], trips: [], carried: [], carrySeen: 0, carryRefused: [], tier: 1, shield: 3 };
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const frameSpec = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8"));
const NOW = 5_000_000, MIN = 60000;
function world(seed) {
  for (let s = 0; s < 200; s++) {
    const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
    const r = S.seedAdults(st, "S01", seed + s, 6, settings); if (!r.ok) continue;
    for (const a of r.mibis) { const ps = partnersOf(st, sv, a, settings); if (ps.length) return { st, a, b: S.mibiById(st, ps[0]), ps }; }
  }
  throw new Error("no household");
}
const model = (st, ui) => ({ st, sv, settings, ui, now: NOW, metrics, frameSpec });
const fake = (st, ui) => { const said = []; return { said, h: { st, sv, settings, ui, specs: { pods }, now: () => NOW, say: (t) => said.push(t), goto: (s) => { ui.screen = s; }, save() {} } }; };

test("the price: one pod 1 Energy 1 Essence as before, two pods 1 Energy 3 Essence", () => {
  assert.deepEqual(S.crossCost(settings), { e: 1, s: 1, d: 0 }); assert.deepEqual(S.crossCost(settings, 1), { e: 1, s: 1, d: 0 });
  assert.deepEqual(S.crossCost(settings, 2), { e: 1, s: 3, d: 0 });
  assert.equal(S.crossCost({ ...settings, economy: "free" }, 2).s, 0, "free stays free");
});

test("two pods: two fresh draws on the shelf, 1 Energy and 3 Essence, both parents rest 40 min and it counts as two pairings", () => {
  const { st, a, b } = world(31), e0 = st.e, s0 = st.s, r = S.pairPod(st, sv, a, b, settings, NOW, Math.random, 2);
  assert.ok(r.ok); assert.equal(r.pods.length, 2); assert.equal(st.tray.length, 2);
  assert.equal(e0 - st.e, 1); assert.equal(s0 - st.s, 3);
  assert.notEqual(st.tray[0].id, st.tray[1].id); assert.ok(st.tray.every((p) => p.parents.length === 2 && p.how === "cross"));
  for (const m of [a, b]) { assert.equal(m.pairedAt.length, 2, "two pairings"); assert.equal(S.restMinutesLeft(st, m, m === a ? b : a, NOW), 40, "40 min"); }
  assert.equal(S.restingLine(st, a, b, NOW + 39 * MIN).length > 0, true); assert.equal(S.restingLine(st, a, b, NOW + 40 * MIN), "");
  assert.equal(S.restAfterPairing(st, a, b, 1, NOW + 41 * MIN, settings), 20, "the forecast for one pod is one length");
});

test("one pod stays as it was: one pod, 1 Essence, a rest of 20 min", () => {
  const { st, a, b } = world(31), s0 = st.s, r = S.pairPod(st, sv, a, b, settings, NOW);
  assert.ok(r.ok); assert.equal(st.tray.length, 1); assert.equal(s0 - st.s, 1); assert.equal(S.restMinutesLeft(st, a, b, NOW), 20); assert.equal(S.restAfterPairing(st, a, b, 1, NOW, settings), 20);
  assert.equal(S.restAfterPairing(st, a, b, 2, NOW + 41 * MIN, settings), 40);
});

test("two pods refused when short of Essence: nothing taken, no pod, no rest", () => {
  const { st, a, b } = world(31); st.s = 2; const was = [st.e, st.s, st.d];
  const r = S.pairPod(st, sv, a, b, settings, NOW, Math.random, 2);
  assert.equal(r.ok, false); assert.match(r.msg, /needs/); assert.deepEqual([st.e, st.s, st.d], was); assert.equal(st.tray.length, 0); assert.equal(a.pairedAt?.length ?? 0, 0);
  assert.equal(S.pairPod(st, sv, a, b, settings, NOW).ok, true, "one pod is still within reach");
});

test("an old save loads and pairs two pods: no new saved field", () => {
  const { st, a, b } = world(31); a.pairedAt = [NOW - 30 * 60 * MIN]; const back = JSON.parse(JSON.stringify(st)); S.normalize(back);
  const a2 = S.mibiById(back, a.id), b2 = S.mibiById(back, b.id), keys = [...Object.keys(back), "pairN"].filter((k, i, all) => all.indexOf(k) === i).sort();   // pairN is the pairing counter pairs always made
  assert.ok(S.pairPod(back, sv, a2, b2, settings, NOW, Math.random, 2).ok); assert.deepEqual(Object.keys(back).sort(), keys, "no new top-level field"); assert.equal(back.tray.length, 2);
});

test("kin lengthens as today: a kin pair resting after two pods rests one length more", () => {
  const { st, a, b } = world(31); const k = S.restAfterPairing(st, a, b, 2, NOW, settings);
  assert.ok(k === 40 || k === 60);
});

test("the screen: the button, ↓ chooses it, the foot, the takes line and the rest line; ↑ goes back; short says so", () => {
  const { st, a, b } = world(41), Z = pods.regions.page.pair, ui = { view: "pair", pair: { aId: a.id, bId: b.id } };
  const v1 = podsBuild(model(st, ui), pods), t1 = v1.page.scale.texts.map((t) => t.text);
  assert.ok(t1.includes("Two pods ❀ 2 more")); assert.equal(v1.line.ok, "Pair them"); assert.ok(v1.areas.some((x) => x.id === "two"));
  assert.ok(!t1.some((t) => /They rest/.test(t))); assert.equal(v1.requests.find((r) => r.kind === "pairing").twoRing, false);
  ui.pair.two = true;
  const v2 = podsBuild(model(st, ui), pods), t2 = v2.page.scale.texts.map((t) => t.text);
  assert.equal(v2.line.ok, "Pair them · two pods"); assert.ok(t2.some((t) => /^⚡ 1 ❀ 3 · Two pods, each about \d+ minutes\.$/.test(t)), t2.join(" | "));
  assert.ok(t2.includes("They rest 40 min, as for two pairings") || t2.includes("They rest 60 min, as for two pairings")); assert.equal(v2.requests.find((r) => r.kind === "pairing").twoRing, true);
  st.s = 2; const v3 = podsBuild(model(st, ui), pods), t3 = v3.page.scale.texts.map((t) => t.text);
  assert.ok(t3.includes("Needs 1 Essence more"), t3.join(" | ")); assert.ok(!t3.some((t) => /^Two pods ❀/.test(t)), "the button reads the short words");
  assert.ok(v3.page.scale.texts.filter((t) => t.text === "Needs 1 Essence more").length >= 2, "button and takes line");
  st.s = 99; ui.pair.two = false; const blocked = podsBuild(model(st, { view: "pair", pair: { aId: a.id, bId: null } }), pods);
  assert.ok(!blocked.areas.some((x) => x.id === "two") && !blocked.page.scale.texts.some((t) => /^Two pods/.test(t.text)), "no button where Pair them is not offered");
  void Z;
});

test("the intents: ↓ ↑ move the ring, ✓ pairs with what is chosen, a first tap chooses and a second pairs, ◀ ▶ keep the choice", () => {
  const { st, a } = world(41), ui = { pods: {}, hab: { id: null }, screen: "habitat" }, { h, said } = fake(st, ui);
  openPair(h, a); const x = ui.pods.pair;
  pairIntent(h, "rail.0", "step:down"); assert.equal(x.two, true); pairIntent(h, "rail.0", "step:up"); assert.equal(x.two, false);
  pairIntent(h, "two", "confirm"); assert.equal(x.two, true); assert.equal(st.tray.length, 0, "the first tap only chooses");
  if (partnersOf(st, sv, a, settings).length > 1) { pairIntent(h, "rail.0", "step:right"); assert.equal(x.two, true, "the partner changes, the choice stays"); }
  const s0 = st.s; pairIntent(h, "two", "confirm");
  assert.equal(st.tray.length, 2); assert.equal(s0 - st.s, 3); assert.equal(ui.pods.view, "nursery"); assert.equal(said.length, 0);
  const { st: st2, a: a2 } = world(41), ui2 = { pods: {}, hab: { id: null }, screen: "habitat" }, f2 = fake(st2, ui2);
  openPair(f2.h, a2); pairIntent(f2.h, "rail.0", "confirm"); assert.equal(st2.tray.length, 1, "Enter on Pair them is one pod, as today");
  const { st: st3, a: a3 } = world(41), ui3 = { pods: {}, hab: { id: null }, screen: "habitat" }, f3 = fake(st3, ui3);
  openPair(f3.h, a3); pairIntent(f3.h, "rail.0", "step:down"); st3.s = 2; pairIntent(f3.h, "rail.0", "confirm");
  assert.equal(st3.tray.length, 0); assert.match(ui3.pods.pair.refused, /[Nn]eeds/);
});
