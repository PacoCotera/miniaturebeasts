// The hatch card as an overlay (hatchcard.json), in Node: the words of the side of a scale (like, beyond, between), the parents line and the markings line; the view's props validate against hatchcard.props.json,
// name no rectangle and say what the pairing screen's forecast says; ✓ Name her opens the namer, ← leaves her in her capsule unnamed and ✓ on her capsule opens the card again until she is named.
//   node --test station/station/tests/
import "./fixtures/rooms.mjs";
import { lineCased } from "./fixtures/line-case.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { hatchcardBuild as hatchcardBuildUnchecked, ofWords, sideWords, markingsWords } from "../src/views/hatchcard-props.mjs";
import { sideOf } from "../src/hatch-landing.mjs";
import { scaleBarPicture } from "../src/scale-bar.mjs";
import { facePicture } from "../src/face-pictures.mjs";
import { trackColours } from "../src/views/hatchcard-props.mjs";
import { scaleAt } from "../src/trait-shapes.mjs";
import { INTENTS } from "../src/intents/index.mjs";
import { openHatchCard, openForYoung } from "../src/intents/hatchcard.mjs";
import { validate } from "./habitat-props.test.mjs";
const hatchcardBuild = lineCased(hatchcardBuildUnchecked, "hatchcard");

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("hatchcard.json"), schema = J("hatchcard.props.json"), W = spec.strings;
const T0 = 1_000_000, settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 };

// Two named parents at home, a pod of their pair grown and opened: one young in her capsule.
function world() {
  const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = st.d = st.s = 99; st.firstMibi = false; S.seedAdults(st, "S01", 5, 4, settings);
  const [a, b] = st.mibis; assert.ok(S.pairPod(st, { v: 8, carried: [], carryReqs: [] }, a, b, settings, T0).ok);
  const pod = st.tray[0]; knownPod(S, st, pod); assert.ok(S.growPod(st, pod, settings, T0).ok); S.skipBud(st, settings);
  const o = S.openBud(st, null, settings, T0 + 60 * 60000); assert.ok(o.ok); return { st, young: o.mibi, a, b };
}
function host(st, young) {
  const h = { st, sv: { v: 8, carried: [], carryReqs: [] }, settings, ui: { hab: { id: young.id, f: "resident", namer: null, placer: null, hatchcard: null, prev: null }, viv: {}, pods: {}, screen: "habitat", meet: young.id }, specs: { hatchcard: spec, placer: J("placer.json"), namer: J("namer.json") }, said: [], saved: 0, now: () => T0 };
  Object.assign(h, { say: (t) => h.said.push(t), goto: (screen) => { h.went = screen; h.ui.screen = screen; }, showRoom: (room) => { h.shown = room; }, save: () => { h.saved++; }, motion: () => false, at: () => {}, play: () => {} });
  return h;
}
const view = (st, young) => hatchcardBuild({ st, settings, mibi: young }, spec);

test("the track runs the trait's two colours, dimmed, with round ends; a round face is a bead with a ring and clear corners", () => {
  assert.deepEqual(trackColours("S01", { id: "body-hue", ends: ["redder", "yellower"] }), ["#864d2b", "#72583b"]);
  assert.deepEqual(trackColours("S01", { id: "body-value", ends: ["dark", "light"] }), ["#2e2a2d", "#989397"]);
  assert.equal(trackColours("S01", { id: "markings", ends: ["a", "b"] }), null);
  const bar = scaleBarPicture({ size: [24, 8], radius: 4, from: "#ff0000", to: "#0000ff", dim: 1, ground: [0, 0, 0] }).rgba(), px = (x, y) => [...bar.slice((y * 24 + x) * 4, (y * 24 + x) * 4 + 4)];
  assert.deepEqual(px(0, 0), [0, 0, 0, 0], "a corner is clear"); assert.deepEqual(px(0, 4), [255, 0, 0, 255]); assert.deepEqual(px(23, 4), [0, 0, 255, 255]);
  const rgb = (n) => ({ bone: [223, 210, 174], libGround: [10, 10, 10], libLine: [20, 20, 20], stone: [90, 90, 90] })[n], lib = { ground: "libGround", frame: "libLine", ticks: { sizes: [], arm: 0 }, round: { ring: "bone", width: 2 }, windows: {} };
  const face = facePicture({ species: "S99", stage: "adult", size: 32, round: true }, lib, rgb).rgba, at = (x, y) => [...face.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 4)];
  assert.equal(at(0, 0)[3], 0, "the corner is clear"); assert.deepEqual(at(16, 1), [223, 210, 174, 255], "the ring is cream"); assert.equal(at(16, 16)[3], 255);
});

test("sideOf: the same step is like a parent, past every parent is beyond the nearest, else between; one parent never gives between", () => {
  const two = [{ name: "Tita", step: 2 }, { name: "Kenya", step: 4 }];
  assert.deepEqual(sideOf(2, two), { kind: "like", names: ["Tita"] });
  assert.deepEqual(sideOf(4, two), { kind: "like", names: ["Kenya"] });
  assert.deepEqual(sideOf(3, two), { kind: "between" });
  assert.deepEqual(sideOf(0, two), { kind: "beyond", end: 0, name: "Tita" });
  assert.deepEqual(sideOf(6, two), { kind: "beyond", end: 1, name: "Kenya" });
  assert.deepEqual(sideOf(3, [{ name: "Tita", step: 3 }, { name: "Kenya", step: 3 }]), { kind: "like", names: ["Tita", "Kenya"] });
  assert.deepEqual(sideOf(5, [{ name: "Tita", step: 2 }]), { kind: "beyond", end: 1, name: "Tita" });
  assert.equal(sideOf(5, []), null);
});

test("the words: like, like both, beyond with the scale's own end word (dark and light as darker and lighter), between, none", () => {
  assert.equal(sideWords(W, { kind: "like", names: ["tita"] }, ["redder", "yellower"]), "like Tita");
  assert.equal(sideWords(W, { kind: "like", names: ["Tita", "Kenya"] }, ["dark", "light"]), "like both");
  assert.equal(sideWords(W, { kind: "beyond", end: 0, name: "Tita" }, ["redder", "yellower"]), "redder than Tita");
  assert.equal(sideWords(W, { kind: "beyond", end: 1, name: "Kenya" }, ["dark", "light"]), "lighter than Kenya");
  assert.equal(sideWords(W, { kind: "between" }, ["dark", "light"]), "between the two");
  assert.equal(sideWords(W, null, ["dark", "light"]), "");
});

test("the parents line: both, one, none; the markings line: like a parent, new, bare without parents, nothing without markings", () => {
  assert.equal(ofWords(W, "Loika", ["tita", "kenya"]), "a young Loika · of Tita and Kenya");
  assert.equal(ofWords(W, "Loika", ["tita"]), "a young Loika · of Tita");
  assert.equal(ofWords(W, "Loika", []), "a young Loika");
  assert.equal(markingsWords(W, { look: "plain", like: ["tita"] }, true), "Markings: plain, like Tita");
  assert.equal(markingsWords(W, { look: "plain", like: ["tita", "kenya"] }, true), "Markings: plain, like Tita and Kenya");
  assert.equal(markingsWords(W, { look: "spotted", like: [] }, true), "Markings: spotted, new");
  assert.equal(markingsWords(W, { look: "spotted", like: [] }, false), "Markings: spotted");
  assert.equal(markingsWords(W, { look: "", like: [] }, true), "");
});

test("the card of a pair's young: the pairing screen's own forecast is the band, her place is her page's, the parents are named", () => {
  const { st, young, a, b } = world(), v = view(st, young), bad = validate(v.overlay, schema, schema);
  assert.deepEqual(bad, [], bad.slice(0, 3).join("; ")); assert.ok(!/"(x|y|w|h|rect|box|pitch)"\s*:/.test(JSON.stringify(v.overlay)), "props name what, never where");
  const r = v.overlay.regions; assert.equal(r.head, "She is here"); assert.equal(r.sub, `a young Loika · of ${S.cap(a.name)} and ${S.cap(b.name)}`);
  const land = S.landOf(st, a, b), fr = frameOf("S01"), trait = (id) => fr.chapters.flatMap((c) => c.traits).find((t) => t.id === id);
  assert.deepEqual(r.rows.map((x) => x.name), ["Tint", "Shade"]);
  r.rows.forEach((row, i) => {
    const [id, key] = i ? ["body-value", "shade"] : ["body-hue", "tint"], want = land[key].range.map((value) => Math.round(scaleAt(fr, trait(id), value) * 10000));
    assert.deepEqual(row.band, want, "the band is the pairing screen's range, placed on the bar");
    assert.ok(row.parents.length === 2 && row.parents.every((p) => /^face:\d+:32:round$/.test(p.face)));
    assert.match(row.side, /^(like .+|.+ than .+|between the two)$/);
    assert.match(row.track, /^scalebar:[0-9a-f]{6}-[0-9a-f]{6}:\d+:r\d+:\d+x\d+$/, "the track runs the trait's two colours"); assert.ok(v.requests.some((q) => q.id === row.track && q.kind === "scalebar"));
    assert.deepEqual(row.parents.map((p) => p.name), [a, b].map((p) => S.cap(p.name)), "each parent's name goes under that parent's face");
  });
  assert.match(r.markings, /^Markings: \w+( \w+)*(, like .+|, new)$/);
  assert.equal(v.line.ok, "Name her"); assert.equal(v.line.back, "Not yet"); assert.deepEqual(v.overlay.focus.targets, [{ id: "card.name", enabled: true }]);
});

test("a found pod's young with one known parent says 'of A' and has no band; one with none says only 'a young Loika'", () => {
  const { st, young, a } = world(); young.parents = null; young.from = { ...young.from, of: a.name };
  let v = view(st, young); assert.equal(v.overlay.regions.sub, `a young Loika · of ${S.cap(a.name)}`);
  assert.ok(v.overlay.regions.rows.every((row) => row.band === null && row.parents.length === 1 && !/between/.test(row.side)));
  assert.deepEqual(validate(v.overlay, schema, schema), []);
  young.from = { ...young.from, of: undefined }; v = view(st, young); assert.equal(v.overlay.regions.sub, "a young Loika");
  assert.ok(v.overlay.regions.rows.every((row) => row.band === null && row.parents.length === 0 && row.side === "")); assert.deepEqual(validate(v.overlay, schema, schema), []);
});

test("a young hatches unnamed; ✓ Name her opens the namer; ← leaves her in her capsule and ✓ on her opens the card again; her name ends it", () => {
  const { st, young } = world(), h = host(st, young); assert.equal(S.unnamedYoung(st, young), true);
  openForYoung(h, young); assert.deepEqual(h.ui.hab.hatchcard, { id: young.id }); assert.equal(h.ui.meet, null, "the card is the meet");
  INTENTS.hatchcard.intent(h, "card.name", "back"); assert.equal(h.ui.hab.hatchcard, null); assert.equal(S.inCapsule(st, young), true); assert.equal(S.unnamedYoung(st, young), true); assert.equal(h.ui.hab.f, "resident"); assert.equal(h.saved, 0); assert.equal(h.went, "pods", "← from the card: the Nursery");
  h.goto("habitat"); openForYoung(h, young); assert.ok(h.ui.hab.hatchcard, "the card again");   // the capsule in the Nursery goes to the habitat first (intents/nursery.mjs)
  INTENTS.hatchcard.intent(h, "card.name", "confirm"); assert.equal(h.ui.hab.hatchcard, null); assert.equal(h.ui.hab.namer?.mode, "meet"); assert.equal(h.ui.hab.namer.id, young.id);
  INTENTS.namer.intent(h, "act.done", "confirm"); assert.equal(S.unnamedYoung(st, young), false); assert.ok(h.ui.hab.placer, "named: where will she live");
  h.ui.hab.placer = null; openForYoung(h, young); assert.ok(h.ui.hab.placer && !h.ui.hab.hatchcard, "a named young goes to the rooms");
});

test("a young who is no longer waiting closes the card", () => {
  const { st, young } = world(), h = host(st, young); openHatchCard(h, young); S.placeYoung(st, young.id, 0, settings, T0);
  INTENTS.hatchcard.intent(h, "card.name", "confirm"); assert.equal(h.ui.hab.hatchcard, null); assert.equal(h.ui.hab.namer, null);
});
