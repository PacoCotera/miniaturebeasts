// A cassette in a pod of your own pair (cassettes-own-1; pictures 6a and 6b): it takes one, starts leaned to the first parent, ◀ ▶ and a tap on a
// parent's face lean it, the lean is kept on the pod, the green and the blue follow it, growing writes the leaned parent's copy away, taking out forgets it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames, frameOf } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import * as U from "../src/cassette-use.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { podIntent } from "../src/intents/nursery.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const pods = JSON.parse(readFileSync(path.join(specs, "pods.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const sv = { v: 8, seed: 7, wid: "w1", turn: 4, bay: [], mibis: [], trips: [], carried: [], carrySeen: 0, carryRefused: [], tier: 1, shield: 3 };
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8")), frameSpec = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8"));
const HUE = "appearance.body-hue";

// a save with one pod of an own pair of two Loika that differ in tint, and a cassette of that kind carrying "yellower" tint
function world() {
  for (let seed = 3; seed < 200; seed++) {
    const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
    const r = S.seedAdults(st, "S01", seed, 6, settings); if (!r.ok) continue;
    const [a, b] = r.mibis.filter((_, i) => i < 6).reduce((best, m, i, all) => best ?? all.slice(i + 1).map((n) => [m, n]).find(([x, y]) => JSON.stringify([...x.genome.loci[HUE]].sort()) !== JSON.stringify([...y.genome.loci[HUE]].sort()) && !S.pairBlock?.(st, sv, x, y, settings)), null) ?? [];
    if (!a) continue;
    const put = S.pairPod(st, sv, a, b, settings, 5_000_000, rng("own" + seed)); if (!put.ok) continue;
    const cassette = makeCassette(frameOf("S01"), { [HUE]: "high" }).cassette;
    st.cassettes = [{ key: "7:0", seed: 7, no: 0, owner: 3, name: "Rue", words: ["tint: yellower"], cassette }];
    return { st, pod: put.pod, a, b };
  }
  throw new Error("no household");
}
const build = (st, ui) => podsBuild({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec }, pods);
const host = (st, key) => { const h = { st, settings, specs: { pods }, said: [], saved: 0, ui: { screen: "pods", pods: { view: "pod", podKey: key, act: "grow" } }, now: () => 5_000_000, save() { h.saved++; }, goto() {}, say: (t) => h.said.push(t) }; return h; };

test("a pod of your own pair takes a cassette, leaned to its first parent; taking it out forgets the lean", () => {
  const { st, pod } = world(), ids = pod.genome.origin.parentIds, essence = st.s;
  assert.equal(U.takeRefusal(st, pod, st.cassettes[0]), null);
  assert.deepEqual(U.putIn(st, pod, "7:0"), { ok: true });
  assert.deepEqual([pod.cassette.key, pod.lean, st.cassettes.length], ["7:0", ids[0], 0]);
  assert.deepEqual(U.takeOut(st, pod), { ok: true });
  assert.deepEqual([pod.cassette, pod.lean, st.cassettes.length, st.s], [undefined, undefined, 1, essence], "nothing spent, the lean forgotten");
});

test("two parents that are one mibi leave nothing to lean to: the pod stays refused", () => {
  const { st, pod } = world(); pod.genome.origin.parentIds = [pod.genome.origin.parentIds[0], pod.genome.origin.parentIds[0]];
  assert.match(U.takeRefusal(st, pod, st.cassettes[0]), /no two parents/);
});

test("◀ ▶ and a tap on a parent's face lean it, kept on the pod and saved; ◀ ▶ on the other buttons still walk between them", () => {
  const { st, pod } = world(), ids = pod.genome.origin.parentIds, key = N.shelfRows(st)[0].key; U.putIn(st, pod, "7:0");
  const h = host(st, key);
  podIntent(h, "", "step:right"); assert.deepEqual([pod.lean, h.saved], [ids[1], 1]);
  podIntent(h, "", "step:left"); assert.equal(pod.lean, ids[0]);
  podIntent(h, "lean.1", "confirm"); assert.deepEqual([pod.lean, st.tray.length], [ids[1], 1], "a tap leans; it grows nothing");
  podIntent(h, "", "step:down"); assert.equal(h.ui.pods.act, "letgo");
  podIntent(h, "", "step:right"); assert.deepEqual([h.ui.pods.act, pod.lean], ["slot", ids[1]], "on the buttons ▶ walks on and leans nothing");
});

test("the page: the blue ring on the face of the parent whose copy gives way, the blue mark and the green follow the lean", () => {
  const { st, pod } = world(), ids = pod.genome.origin.parentIds, key = N.shelfRows(st)[0].key; U.putIn(st, pod, "7:0");
  const at = (n) => { pod.lean = ids[n]; const page = build(st, { view: "pod", podKey: key }); return { page, req: page.requests.find((r) => r.kind === "podpage") }; };
  const first = at(0), second = at(1);
  const tint = (x) => x.req.bars[0];
  assert.ok(tint(first).blue > tint(first).x, "the cassette's copy is drawn on the Tint bar");
  assert.equal(tint(first).blue, tint(second).blue, "the blue mark is the cassette's: the lean does not move it");
  assert.notDeepEqual(tint(first).range, tint(second).range, "the green moves with the lean");
  assert.equal(first.req.faces.find((f) => f.parent === ids[0]) !== undefined, true);
  assert.notDeepEqual(first.req.lean.ring, second.req.lean.ring, "the ring stands on the other face");
  assert.ok(first.page.areas.some((a) => a.id === "lean.0") && first.page.areas.some((a) => a.id === "lean.1"), "a touch box on each face");
  const words = first.page.page.scale.texts.map((t) => t.text);
  assert.ok(words.some((w) => /^Rue's cassette: tint, yellower, one copy$/.test(w)) && words.some((w) => /^In place of .+'s tint copy\.$/.test(w)), words.join(" | "));
});

test("growing writes the cassette's copy in place of the leaned parent's and keeps the other's; 2 Essence; the lean is gone", () => {
  const { st, pod } = world(), ids = pod.genome.origin.parentIds; U.putIn(st, pod, "7:0");
  for (const n of [0, 1]) {
    const probe = structuredClone(pod); probe.lean = ids[n];
    const before = [...probe.genome.loci[HUE]], r = U.growPod(Object.assign(structuredClone(st), { tray: [probe] }), probe, settings, 5_000_000);
    assert.equal(r.ok, true);
    assert.equal(r.bud.genome.loci[HUE][n], "high", "the leaned parent's copy gave way");
    assert.equal(r.bud.genome.loci[HUE][1 - n], before[1 - n], "the other parent's copy stays");
    assert.equal(r.bud.cassette.at, n);
  }
  const was = st.s, r = U.growPod(st, pod, settings, 5_000_000);
  assert.deepEqual([r.ok, was - st.s, pod.lean], [true, 2, undefined]);
});

test("a look with no bar on the page gets a line: the cassette's copy, then the other parent's; it follows the lean", () => {
  const { st, pod, a: first, b: second } = world(), ids = pod.genome.origin.parentIds, key = N.shelfRows(st)[0].key;
  const EYES = "growth.exterior-eye-size-ratio", fr = frameOf("S01"), have = [...first.genome.loci[EYES], ...second.genome.loci[EYES]];
  const copy = fr.loci.find((locus) => locus.id === EYES).alleles.find((allele) => !have.includes(allele)) ?? "large";
  st.cassettes[0].cassette = makeCassette(fr, { [HUE]: "high", [EYES]: copy }).cassette;
  U.putIn(st, pod, "7:0");
  const leaned = (at) => {
    pod.lean = ids[at]; const page = build(st, { view: "pod", podKey: key });
    return { words: page.page.scale.texts.map((each) => each.text), letgo: page.areas.find((area) => area.id === "letgo").rect };
  };
  const toTita = leaned(0), toKenya = leaned(1), eyes = (view) => view.words.filter((word) => /^Eyes: /.test(word));
  assert.equal(eyes(toTita).length, 1, toTita.words.join(" | "));
  assert.match(eyes(toTita)[0], /^Eyes: [^,]+, with \S+'s .+\.$/);
  assert.notEqual(eyes(toTita)[0], eyes(toKenya)[0], "the other parent's name and copies follow the lean");
  assert.ok(!toTita.words.some((word) => /^Tint: /.test(word)), "Tint has a bar: no line");
  const own = pods.regions.page.podpage, down = own.letgo.rect[1] + own.pair.own.lineGap;
  assert.equal(toTita.letgo[1], down, "one line: the buttons stand one line lower");
});

test("the rare cassette in a pod of your own pair: it takes it, leans, and the page names the copy past big for either lean; growing spends 4 Essence", () => {
  const { st, pod } = world(), ids = pod.genome.origin.parentIds, key = N.shelfRows(st)[0].key;
  st.cassettes[0].cassette = makeCassette(frameOf("S01"), { "signature.size": 0.363051 }).cassette;
  st.cassettes[0].cassette.reach = true;
  assert.equal(U.putIn(st, pod, "7:0").ok, true);
  for (const n of [0, 1]) {
    pod.lean = ids[n];
    const words = build(st, { view: "pod", podKey: key }).page.scale.texts.map((t) => t.text);
    assert.ok(words.some((w) => /^Signature size: past big, with .+'s big\.$/.test(w)), words.join(" | "));
  }
  st.s = 9; assert.equal(U.growPod(st, pod, settings, 5_000_000).ok, true); assert.equal(st.s, 5, "4 Essence, with the lean");
});
