// station-facts-agree-1: every Station screen says the same about who stands where, what is new and what a rim means. Fixture:
// the whole-Station review's household
// (fixtures/facts-agree-household.json: Tita, Kenya and Simba, one marking line). One test a ruling (8, 9, 10, 11, 12, 20).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames, frameOf, cross } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import { shapeModel, scalePlace } from "../src/trait-shapes.mjs";
import { pageView } from "../src/views/page-props.mjs";
import { spreadPins, PIN_GAP } from "../src/views/pin-spread.mjs";
import { speciesBuild } from "../src/views/library-kind.mjs";
import { stripGroups, stripRim, boardOf } from "../src/nursery-board.mjs";
import { markingChoices } from "../src/pairing-model.mjs";
import { pageBoardPicture } from "../src/reading-pictures.mjs";
import { pairingPicture } from "../src/nursery-pictures.mjs";
import { newTag } from "../src/views/nursery-props.mjs";
import { lookText, signatureWords } from "../src/look-words.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), pods = J("pods.json"), library = J("library.json"), frameSpec = J("frame.json");
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const fr = frameOf("S01"), coat = fr.chapters[0], trait = (id) => fr.chapters.flatMap((c) => c.traits).find((t) => t.id === id);

function household() {
  const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
  const f = JSON.parse(readFileSync(path.join(here, "fixtures/facts-agree-household.json"), "utf8"));
  st.mibis = f.mibis; st.aim = f.aim; st.knownIds = f.knownIds ?? st.knownIds;
  return st;
}
const named = (st, n) => st.mibis.find((m) => m.name === n);
const pic = (st, ui) => { let out; pageView({}, { st, ui: { page: named(st, "Tita").id, lane: 0, ...ui }, metrics, frameSpec }, pods, (r) => { out = r; return 1; }); return out; };

test("8: every other of yours has a pin on her Tint, as on her Shade, and a dot on her board that her mark does not cover", () => {
  const st = household();
  for (const trait of [0, 1]) assert.equal(pic(st, { at: "scale", trait }).sc.pins.length, 3, `trait ${trait}: Tita, Kenya and Simba each have a pin`);
  const xs = pic(st, { at: "scale", trait: 0 }).sc.pins.map((p) => p.x).sort((a, b) => a - b);
  xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= PIN_GAP * 400, "pins do not stand on one another"));
  assert.deepEqual(spreadPins([0.3, 0.3, 0.9], [0.35]).map((x) => +x.toFixed(2)), [0.23, 0.47, 0.9], "close or equal places are spread by a pin's width, her own place kept");
  const board = pic(st, { at: "board" }), row = board.groups[0].rows[0], x = (t) => row.bx + 9 + t * (row.scale.w - 18);
  const px = pageBoardPicture(board), W = board.size[0], at = (cx, cy) => px[(cy * W + cx) * 4];
  for (const t of row.scale.others) assert.ok(at(Math.round(x(t)), Math.round(row.cy)) > 180, "the dot of one of yours is cream on her board's Tint row, not under her mark's ring");
});

test("9: a small face stands under the look its mibi wears, never under one it only carries", () => {
  const st = household(), t = trait("markings"), set = pic(st, { at: "scale", trait: 2 }).set;
  const wearing = st.mibis.filter((m) => shapeModel(fr, t, m.genome).looks.some((l) => l.shows)).length;
  const carriers = st.mibis.filter((m) => shapeModel(fr, t, m.genome).looks.some((l) => l.hidden)).length;
  assert.ok(carriers > 0, "the household has looks that are only carried");
  assert.equal(set.kin.length, wearing, "one face a mibi, under the look it wears");
});

test("10: a look from your own pairs' pods wears the green rim, under the shelf board's heading; the dashed rim is for a wild one", () => {
  assert.equal(stripRim({ green: true }), "green"); assert.equal(stripRim({ green: false }), "seen");
  const groups = stripGroups([{ word: "a", green: false }, { word: "b", green: true }, { word: "c", green: true }], 3);
  assert.deepEqual(groups.map((g) => [g.green, g.items.map((s) => s.word)]), [[true, ["b", "c"]], [false, ["a"]]], "green first, the wild ones after");
  const st = household(), a = named(st, "Tita"), b = named(st, "Kenya"); a.rests = false; b.rests = false; const made = S.pairPod(st, {}, a, b, settings, 2_000_000, () => 0.5); assert.ok(made.ok, made.msg);
  const board = boardOf(st, "S01"), kind = (ui) => speciesBuild({ st, sv: {}, settings, ui: { species: "S01", state: "board", open: null, cur: null, l2: {}, ...ui }, metrics }, library, frameSpec, pods);
  const greens = board.strip.filter((s) => s.green);
  assert.ok(greens.length, "the pair's pod brings a look new to you");
  {
    const page = kind({}), rims = page.requests.find((r) => r.kind === "pageboard").alone.map((x) => x.rim);
    assert.ok(rims.includes("green"), "the Library's strip draws a pair's look in green"); 
    assert.ok(JSON.stringify(page.props).includes("none of your Loikas shows these yet".toUpperCase()), "under the shelf board's heading");
  }
});

test("11: a card the young cannot land on is dimmed, not dashed", () => {
  const card = (dim) => ({ id: "none", x: 10, y: 10, d: 44, dim, marks: [], mark: 14, tag: null }), W = 80, rimAlong = (r) => { const px = pairingPicture({ size: [W, 80], left: [0, 0, 0, 0], panel: { ground: [0, 0, 0] }, stands: [], names: [], bars: [], cards: [r], ok: null }); return Array.from({ length: 20 }, (_, i) => px[(11 * W + 22 + i) * 4 + 1]); };
  const dimmed = rimAlong(card(true)), open = rimAlong(card(false));
  assert.equal(new Set(dimmed).size, 1, "a dimmed card's edge has no dashes: one value all along");
  assert.notDeepEqual(dimmed, open, "the card the young can land on keeps its green rim");
});

test("12: one rule for new to you: the cards, the example young and the shelf's words change together when a young comes to live at home", () => {
  const st = household(), tm = trait("markings"), a = named(st, "Tita"), b = named(st, "Kenya"), worn = (m) => shapeModel(fr, tm, m.genome).looks.find((l) => l.shows)?.look;
  const word = (look) => ({ kind: "set", trait: tm.id, word: look }), cardOf = (look) => markingChoices(st, a, b).find((c) => c.word === look);
  for (const c of markingChoices(st, a, b)) assert.equal(c.isNew, N.newToYou(st, a, word(c.word)), `card ${c.word}: the card and the shelf ask one question`);
  const young = S.exampleYoung(st, a, b, 40).find((q) => { const look = worn(q); return look && look !== "plain" && cardOf(look)?.isNew; }); assert.ok(young, "an example young wears a look new to you");
  const look = worn(young), home = { ...a, id: "99", name: "Nina", genome: young.genome }; st.mibis.push(home);
  assert.equal(N.newToYou(st, a, word(look)), false, "once she lives at home the look is not new to the shelf");
  assert.equal(cardOf(look).isNew, false, "nor to the card");
  assert.equal(S.exampleYoung(st, a, b, 40).filter((q) => worn(q) === look).every((q) => !N.knownWords(q, 4).some((w) => w.word === look && N.newToYou(st, q, w))), true, "nor to the example young that wear it");
});

test("20: Shade for Tita + Kenya has no stretch in the engine: every young lands at the one place between the two", () => {
  const st = household(), a = named(st, "Tita"), b = named(st, "Kenya"), tv = trait("body-value"), th = trait("body-hue"), land = S.landOf(st, a, b);
  let seed = 12345; const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const shade = new Set(), tint = new Set(); for (let i = 0; i < 300; i++) { const g = cross(fr, a, b, { rng, kinship: S.kinshipOf(st, a, b) }); shade.add(scalePlace(fr, tv, g).shows); tint.add(scalePlace(fr, th, g).shows); }
  assert.equal(shade.size, 1, "300 draws, one Shade"); assert.ok(tint.size > 1, "Tint does stretch");
  assert.equal(land.shade.range[0], land.shade.range[1], "the screen's range is the engine's: a point"); assert.equal(land.shade.range[0], [...shade][0]);
  assert.deepEqual(shapeModel(fr, tv, a.genome).copies, [a.genome && shapeModel(fr, tv, a.genome).shows, shapeModel(fr, tv, a.genome).shows], "Tita carries the same shade twice, so her two blue marks stand on her gold one");
});

test("21: the Library's own Tint page gives every mibi of yours a face, spread by a pin's width, as her page does", () => {
  const st = household(), ui = (open) => ({ species: "S01", state: "open", open, cur: "open", l2: {} });
  const kind = (open) => speciesBuild({ st, sv: {}, settings, ui: ui(open), metrics }, library, frameSpec, pods);
  const pins = kind({ chapter: coat.id, trait: "body-hue" }).requests.find((req) => req.kind === "pagescale").sc.pins;
  assert.equal(pins.length, 3, "Tita, Kenya and Simba each have a face on the Library's Tint");
  const xs = pins.map((pin) => pin.x).sort((low, high) => low - high), bar = library.l2.open.scale.x1 - library.l2.open.scale.x0;
  xs.slice(1).forEach((at, index) => assert.ok(at - xs[index] >= PIN_GAP * bar - 1, "the faces do not stand on one another"));
});

test("22: a shelf row names one new look: a set's look before a scale's end, and the count of the others after it", () => {
  const st = household(), tita = named(st, "Tita"), kenya = named(st, "Kenya"); tita.rests = false; kenya.rests = false;
  assert.ok(S.pairPod(st, {}, tita, kenya, settings, 2_000_000, () => 0.5).ok);
  const row = N.shelfRows(st).find((one) => one.kind === "pair"), kinds = row.news.map((look) => look.kind);
  assert.deepEqual(kinds, [...kinds].sort((first, second) => (second === "set") - (first === "set")), "every set look comes before every scale end");
  const tag = newTag(pods.strings.nursery, pods.regions.page.nursery.shelf, row);
  assert.equal(tag.text, "saddled coat +3", "Tita + Kenya: the marking first, then the count of the other three");
  assert.equal(lookText("S01", "x", "short", true, "Leg length"), "short legs");
  assert.equal(lookText("S01", "x", "stout", true, "Tail girth"), "stout tail");
  assert.equal(lookText("S01", "x", "close", true, "Eye spacing"), "close-set eyes");
  assert.equal(lookText("S01", "x", "curious", false, "Attitude"), "curious face");
  assert.equal(lookText("S01", "x", "thin rings", true, "Eyes"), "thin rings");
  assert.equal(lookText("S01", "x", "fast", true, "Pace"), "", "a trait with no form says nothing");
  const said = (species, trait, word) => lookText(species, trait, word, true, trait);
  const looks = [["eye-size", "large"], ["pace", "quick"], ["curiosity", "seeking"], ["strength", "light"], ["flap", "slow beat"]];
  looks.push(["phase", "faint"], ["drive", "bursts"], ["brow-tassels", "off"]);
  assert.deepEqual(looks.map(([trait, word]) => said("S03", trait, word)),
    ["large eyes", "quick pace", "always seeking", "little strength", "slow wingbeat", "faint body", "goes in bursts", "no tassels"]);
  assert.equal(said("S04", "weave", "straight"), "runs straight");
  for (const word of ["between", "ordinary", "off/on"]) assert.equal(said("S03", "thrift", word), "", `${word} is never shown`);
  assert.equal(said("S03", "thrift", "thrifty"), "thrifty");
  const signs = [signatureWords("S20", 3, "small"), signatureWords("S01", 1, "big"), signatureWords("S20", null, "big")];
  signs.push(signatureWords("S11", null, "", "coiled"), signatureWords("S03", null, "small", "coiled"));
  assert.deepEqual(signs, ["3 small coins", "1 big leaf", "big coins", "coiled antennae", "small coiled tail tip"]);
  assert.equal(lookText("S16", "signature-size", "big", true, "Signature size"), "big sparks");
});
