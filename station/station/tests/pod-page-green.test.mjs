// A pod of your own pair draws where its young can land as the pairing screen does (picture 10): the same stretches and cards for the same two parents, placed on the pod's page; a returned parent leaves the page as it was.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as P from "../src/pairing.mjs";
import * as N from "../src/nursery.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { partnersOf } from "../src/views/pairing-props.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { aimOf } from "../src/pairing-model.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const pods = JSON.parse(readFileSync(path.join(specs, "pods.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const sv = { v: 8, seed: 7, wid: "w1", turn: 4, bay: [], mibis: [], trips: [], carried: [], carrySeen: 0, carryRefused: [], tier: 1, shield: 3 };
const NOW = 5_000_000;
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8")), frameSpec = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8"));

function world(seed) {
  for (let s = 0; s < 200; s++) {
    const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
    const r = S.seedAdults(st, "S01", seed + s, 6, settings); if (!r.ok) continue;
    const g = rng(`pg:${seed}:${s}`);
    for (const m of r.mibis) m.genome.loci[P.MARKING] = [g() < 0.35 ? "on" : "off", g() < 0.35 ? "on" : "off"];
    if (aimOf(st, "S01")) { for (const a of r.mibis) { const ps = partnersOf(st, sv, a, settings); if (ps.length) return { st, a, b: S.mibiById(st, ps[0]) }; } }
  }
  throw new Error("no household");
}
const build = (st, ui) => podsBuild({ st, sv, settings, ui, now: NOW, metrics, frameSpec }, pods);
// the parts of the stretches and cards that say where the young land, apart from where the screen stands them
const landOf = (req) => ({
  bars: req.bars.map((b) => ({ range: b.range.map((edge) => Math.round(((edge - b.x) / b.w) * 50)), marks: b.marks.map((mark) => ({ id: mark.id, at: Math.round(((mark.cx - b.x) / b.w) * 50) })) })),
  cards: req.cards.map((c) => ({ id: c.id, word: c.word, crop: c.crop, dim: c.dim, marks: c.marks, tagged: !!c.tag })),
});

test("a pair pod's page draws the pairing screen's own stretches and cards for the same two parents", () => {
  const { st, a, b } = world(31), put = S.pairPod(st, sv, a, b, settings, NOW, rng("pod")); assert.ok(put.ok, put.msg);
  const key = N.shelfRows(st)[0].key;
  const page = build(st, { view: "pod", podKey: key }), pair = build(st, { view: "pair", pair: { aId: a.id, bId: b.id } });
  const onPage = page.requests.find((r) => r.kind === "podpage"), onPair = pair.requests.find((r) => r.kind === "pairing");
  assert.ok(onPair.bars.length >= 1 && onPage.bars.length === onPair.bars.length);   // the cards need the signed masters, which a unit run does not place: they are compared live
  assert.deepEqual(landOf(onPage), landOf(onPair));
  const t = page.page.scale.texts.map((x) => x.text);
  assert.ok(t.includes("WHERE ITS YOUNG CAN LAND") && t.includes("Tint"), t.join(" | "));
  assert.ok(!t.some((x) => /^Tint: |^Shade: /.test(x)), "the green is no longer written as lines");
});

test("a parent returned to the wild changes nothing on the page: it draws from the pod's snapshots", () => {
  const { st, a, b } = world(31); assert.ok(S.pairPod(st, sv, a, b, settings, NOW, rng("pod")).ok);
  const key = N.shelfRows(st)[0].key, was = landOf(build(st, { view: "pod", podKey: key }).requests.find((r) => r.kind === "podpage"));
  a.released = true;
  const now = landOf(build(st, { view: "pod", podKey: key }).requests.find((r) => r.kind === "podpage"));
  assert.deepEqual(now.bars, was.bars); assert.deepEqual(now.cards.map((c) => c.marks.length), was.cards.map((c) => c.marks.length));
});

test("a found pod's page draws no stretches and no cards", () => {
  const { st } = world(31); st.tray.push({ id: "wild-1", sp: "S01", species: "S01", g: "meadow", how: "found", n: 1, genome: S.mibiById(st, st.mibis[0].id).genome, read: [] });
  const page = build(st, { view: "pod", podKey: N.shelfRows(st)[0].key }), req = page.requests.find((r) => r.kind === "podpage");
  assert.deepEqual([req.bars, req.cards], [[], []]);
});

test("a pair pod's page names the looks that have no stretch, as the shelf row's first look does", () => {
  let seen = 0;
  for (let seed = 1; seed < 40 && !seen; seed++) {
    const { st, a, b } = world(seed); if (!S.pairPod(st, sv, a, b, settings, NOW, rng("pod")).ok) continue;
    const row = N.shelfRows(st)[0], look = row.words.find((w) => !["body-hue", "body-value", "markings"].includes(w.trait)); if (!look) continue;
    const name = N.lookName(look.kind === "scale", look.word, "");
    const t = build(st, { view: "pod", podKey: row.key }).page.scale.texts.map((x) => x.text).find((x) => x.startsWith("Also: "));
    assert.ok(t && t.includes(look.kind === "scale" ? look.word : name), `${seed}: ${t}`); seen++;
  }
  assert.ok(seen, "no pod with such a look in 40 households");
});
