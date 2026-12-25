// The two shapes of a trait (build step 1): which shape a trait is comes from the kind's rules, never a table; a scale reads the two copies of a genome; a set marks what she shows, what she hides and what none of
// the player's mibis has; the pictures come at three sizes with the words they name, and the same model gives the same bytes.
//   node --test prototypes/station/tests/trait-shapes.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import { shapeOf, shapeModel, scaleModel, setModel } from "../src/trait-shapes.mjs";
import { SIZES, shapePicture, cardsOf } from "../src/trait-shape-pictures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))).filter((f) => !f.species.draft));
const loika = frameOf("S01"), traits = loika.chapters.flatMap((c) => c.traits), T = (id) => traits.find((t) => t.id === id);
const genome = (seed) => podGenome(loika, seed);

test("the Loika has fourteen scales and four sets, read from the kind's rules", () => {
  assert.deepEqual([traits.filter((t) => shapeOf(loika, t) === "scale").length, traits.filter((t) => shapeOf(loika, t) === "set").length], [14, 4]);
  assert.deepEqual(traits.filter((t) => shapeOf(loika, t) === "set").map((t) => t.id).sort(), ["attitude", "iris", "markings", "signature-count"]);
});

test("every kind: every non-sealed trait is one of the two shapes, and a model builds for it", () => {
  for (const id of ["S01", "S03", "S05", "S12"]) { const fr = frameOf(id); if (!fr) continue; const g = podGenome(fr, 3);
    for (const ch of fr.chapters) for (const t of ch.traits) { const m = shapeModel(fr, t, g); assert.equal(m.shape, shapeOf(fr, t)); assert.equal(m.id, t.id); } }
});

test("a scale: the two copies and what she shows are on 0..1 of the kind's range; ends and middle are the frame's words", () => {
  const g = genome(7), m = scaleModel(loika, T("body-value"), g);
  assert.equal(m.shape, "scale"); assert.equal(m.copies.length, 2); for (const v of [...m.copies, m.shows]) assert.ok(v >= 0 && v <= 1);
  assert.ok(Math.abs(m.shows - (m.copies[0] + m.copies[1]) / 2) < 1e-6, "she shows the middle of her two copies");
  assert.deepEqual(m.ends, ["dark", "light"]); assert.equal(m.mid, "between");
  assert.equal(scaleModel(loika, T("signature-size"), g).mid, "", "two words, no middle");
});

test("a scale: the player's other mibis stand where they are; a rough stretch is clamped", () => {
  const m = scaleModel(loika, T("body-hue"), genome(1), [genome(2), genome(3)], [-0.2, 0.4]);
  assert.equal(m.others.length, 2); assert.deepEqual(m.rough, [0, 0.4]);
});

test("a set: one look is shown, at most one is hidden, a look none of the player's has is marked", () => {
  const g = genome(11), m = setModel(loika, T("markings"), g, []);
  assert.equal(m.looks.length, 6); assert.equal(m.looks.filter((l) => l.shows).length, 1); assert.ok(m.looks.filter((l) => l.hidden).length <= 1);
  for (const l of m.looks) assert.equal(l.none, !l.shows && !l.hidden);
  const withOthers = setModel(loika, T("markings"), g, [genome(5)]);
  for (const l of withOthers.looks) if (l.others > 0) assert.equal(l.none, false);
});

test("the pictures: three sizes, the size the table says, the same bytes twice", () => {
  const models = [shapeModel(loika, T("body-value"), genome(7), [genome(2)]), shapeModel(loika, T("markings"), genome(11), [genome(5)])];
  for (const m of models) for (const size of Object.keys(SIZES)) {
    const a = shapePicture(m, size), b = shapePicture(m, size);
    assert.deepEqual([a.w, a.h], SIZES[size]); assert.equal(a.rgba.length, a.w * a.h * 4); assert.deepEqual(a.rgba, b.rgba);
    assert.ok(a.rgba.some((v, i) => i % 4 === 3 && v > 0), "something is drawn");
  }
});

test("the layout: a set's cards stay inside the picture at every look count; no per-size picture is bigger than its plate", () => {
  for (const n of [1, 2, 3, 5, 6]) for (const size of ["large", "pictured", "small", "tiny"]) {
    const L = { cards: cardsOf(n, size), w: SIZES[size][0], h: SIZES[size][1] };
    for (const c of L.cards) assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= L.w && c.y + c.h <= L.h, `${n} cards, ${size}`);
  }
  assert.ok(SIZES.large[1] <= 156 && SIZES.pictured[1] <= 152 && SIZES.small[1] <= 104 && SIZES.tiny[1] <= 84 && SIZES.large[0] <= 334, "the read plates (pods.json read1/read3/read4)");
});

test("crops of the seven kinds after the Loika: every master is placed and signed, every window lies inside the art, a look or end with none is left out", async () => {
  const { CROPS, ART } = await import("../src/trait-crops.mjs");
  const root = path.resolve(here, "../../ui/assets/masters"), idx = JSON.parse(readFileSync(path.resolve(root, "index.json"), "utf8")), prov = JSON.parse(readFileSync(path.resolve(root, "provenance.json"), "utf8")).masters;
  const masters = idx.masters ?? idx.files ?? idx, inside = ([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= ART[0] && y + h <= ART[1];
  const ids = (k) => [...Object.values(k.ends ?? {}).flatMap((e) => e.masters), ...Object.values(k.round ?? {}).flat(), ...Object.values(k.cards.markings.masters)].filter(Boolean);
  assert.deepEqual(Object.keys(CROPS).sort(), ["S01", "S02", "S03", "S07", "S08", "S12", "S17", "S20"]);
  for (const sid of ["S02", "S03", "S07", "S08", "S12", "S17", "S20"]) {
    const k = CROPS[sid], c = k.cards.markings;
    for (const m of ids(k)) { assert.ok(masters[m], m + " is placed"); assert.match(prov[m]?.signed ?? "", /art (lead|director)/, m + " is signed"); }
    for (const e of Object.values(k.ends)) assert.ok(inside(e.window), sid + " end window");
    for (const w of [c.window, c.square, c.kind.window]) assert.ok(inside(w), sid + " card window");
    assert.ok(k.ends["body-value"] && Object.keys(c.masters).length >= 4, sid + " has Shade and most looks");
  }
  assert.equal(CROPS.S02.ends["body-hue"], undefined);   // no redder or yellower coat is signed for the Untuva
  assert.equal(CROPS.S20.round["body-hue"][0], null);   // nor a redder one for the Tuliko
  assert.equal(CROPS.S17.cards.markings.masters.plain, undefined);
});

test("crops of signed art (build 2): Tint, Shade and Markings of the Loika have them, named from signed masters; the pictured size lays them in and nothing else has art", async () => {
  const { cropSpecOf, coverWindow, CROPS } = await import("../src/trait-crops.mjs"), { picSizeOf, slotsOf } = await import("../src/trait-shape-pictures.mjs");
  const idx = JSON.parse(readFileSync(path.resolve(here, "../../ui/assets/masters/index.json"), "utf8")), prov = JSON.parse(readFileSync(path.resolve(here, "../../ui/assets/masters/provenance.json"), "utf8")).masters;
  const masters = idx.masters ?? idx.files ?? idx;
  for (const t of ["body-hue", "body-value"]) { const s = cropSpecOf("S01", scaleModel(loika, T(t), genome(1))); assert.equal(s.ends.length, 3); for (const m of s.ends) { assert.ok(masters[m], m + " is placed"); assert.match(prov[m]?.signed ?? "", /art (lead|director)/, m + " is signed"); } }
  const mk = cropSpecOf("S01", setModel(loika, T("markings"), genome(1))); assert.deepEqual(Object.keys(mk.cards).sort(), T("markings").looks.slice().sort());
  for (const m of Object.values(mk.cards)) { assert.ok(masters[m], m + " is placed"); assert.match(prov[m]?.signed ?? "", /art (lead|director)/, m + " is signed"); }
  assert.equal(cropSpecOf("S01", setModel(loika, T("signature-count"), genome(1))), null);   // no art for it: its slots stay named and empty
  assert.equal(cropSpecOf("S02", scaleModel(loika, T("body-hue"), genome(1))), null);
  assert.deepEqual(slotsOf(setModel(loika, T("signature-count"), genome(1)), "large").length, 5);
  assert.deepEqual(slotsOf(scaleModel(loika, T("body-hue"), genome(1)), "pictured"), []);   // a pictured trait has no empty slot
  assert.equal(picSizeOf(scaleModel(loika, T("head"), genome(1)), "large"), null);
  assert.deepEqual(coverWindow([20, 150, 270, 120], 92, 32).slice(2), [270, 94]);   // narrowed to the picture's shape, never stretched
  assert.ok(Object.keys(CROPS).every((k) => /^S\d\d$/.test(k)));
});

test("kind page cards: each signed chip is a placed master; a look with no chip has no card art", async () => {
  const { kindCardOf, roundOf } = await import("../src/trait-crops.mjs"), root = path.resolve(here, "../../ui/assets/masters");
  const masters = JSON.parse(readFileSync(path.join(root, "index.json"), "utf8")).masters;
  const prov = JSON.parse(readFileSync(path.join(root, "provenance.json"), "utf8")).masters;
  const placed = [["S01", "signature-count", ["1", "2", "3", "4", "5"]], ["S02", "signature-count", ["4", "5", "6", "7"]], ["S16", "signature-count", ["3", "4", "5"]]];
  for (const [kind, trait, looks] of placed) {
    for (const look of looks) {
      const card = kindCardOf(kind, trait, look);
      assert.ok(masters[card?.master], `${kind} ${trait} ${look} is placed`);
      assert.match(prov[card.master].signed, /art director/);
    }
  }
  const [short, stand, long] = roundOf("S01", "leg-length");
  assert.equal(short, null);
  for (const id of [stand, long]) assert.match(prov[id].signed, /art director/);
  assert.equal(kindCardOf("S01", "head", "big"), null);
  assert.equal(kindCardOf("S09", "signature-count", "9"), null);
});
