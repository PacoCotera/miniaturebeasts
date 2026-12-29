// The realm's one rare cassette: Signature size past big, nothing else. Room past big is known from frame version 10 only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, wildGenome, podGenome, cross, checkGenome, decodeStampCode, stampCode } from "../src/genome.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { realmCassettes } from "../src/realm-cassettes.mjs";
import { writeCassette, copyKind, scaleBounds, makeCassette } from "../../species/framework/cassette.mjs";
import { LOCI, gridLocus, stepValue, stepOf, alleleIds, digestAt, copyValue } from "../../species/framework/catalogue.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const frame = JSON.parse(readFileSync(path.resolve(here, "../../species/frames/language/species-S01.json"), "utf8"));
const SIZE = "signature.size", size = LOCI.get(SIZE), FAR = 0.363051;
const ids = Array.from({ length: 12 }, (_, i) => i + 1);
const num = (c) => (typeof c === "number" ? c : copyValue(gridLocus(size, 10), c));
const kinds = Object.fromEntries(["S02", "S03", "S07", "S08", "S12", "S17", "S20"].map((id) => [id, JSON.parse(readFileSync(path.resolve(here, `../../species/frames/language/species-${id}.json`), "utf8"))]));
setFrames([frame, ...Object.values(kinds)]);

test("the catalogue holds far (0.363051, the 74th step) from frame version 10; older frames and older digests do not move", () => {
  assert.deepEqual(alleleIds(SIZE, 9), ["low", "high"]);
  assert.deepEqual(alleleIds(SIZE, 10), ["low", "high", "far"]);
  assert.equal(size.alleles.find((a) => a.id === "far").value, FAR);
  assert.equal(digestAt(9).slice(0, 12), "ae6bf810ca4e");
  const old = gridLocus(size, 8), wide = gridLocus(size, 10);
  assert.equal(stepValue(old, 59), 0.33); assert.equal(stepValue(wide, 59), 0.33, "the grid up to big is the old one"); assert.equal(stepValue(wide, 74), FAR); assert.equal(stepOf(wide, FAR), 74); assert.equal(stepOf(old, FAR), -1);
  for (let k = 0; k <= 59; k++) assert.equal(stepValue(wide, k), stepValue(old, k));
  assert.equal(alleleIds("growth.crown-height-ratio", 10).length, 2, "the crown record has no far allele");
});

test("the Loika keeps frame version 8 and has the grid of version 10: Signature size reaches a quarter of the wild width past big", () => {
  assert.equal(frame.frameVersion, 8); assert.equal(frame.gridFrame, 10);
  const { wild, reach } = scaleBounds(frame, SIZE);
  assert.deepEqual(wild, [0.2, 0.33]);
  assert.ok(Math.abs(reach[1] - FAR) < 1e-9, String(reach));
  assert.equal(copyKind(frame, SIZE, FAR), "reach");
  assert.equal(copyKind(frame, SIZE, "high"), "wild");
});

test("200 wild Loikas and 200 young of wild pairs stay within small to big", () => {
  const wild = (c, i) => assert.ok(num(c) >= 0.2 - 1e-9 && num(c) <= 0.33 + 1e-9, `${i}: ${c}`);
  for (let i = 1; i <= 200; i++) wildGenome(frame, 3, i).loci[SIZE].forEach((c) => wild(c, i));
  const r = rng("young");
  for (let i = 1; i <= 200; i++) {
    const a = wildGenome(frame, 5, i), b = wildGenome(frame, 5, i + 200);
    cross(frame, { id: 1, genome: a }, { id: 2, genome: b }, { rng: r }).loci[SIZE].forEach((c) => wild(c, i));
  }
});

test("60 seeds: one rare cassette, a Loika's, last, far Signature size alone, deterministic, no repeated look; held back by default", () => {
  for (let seed = 1; seed <= 60; seed++) {
    assert.ok(!realmCassettes(frame, seed).some((entry) => entry.cassette.reach), "held back by default");
    const set = realmCassettes(frame, seed, { rare: true }), again = realmCassettes(frame, seed, { rare: true });
    assert.deepEqual(set, again);
    const rare = set.filter((entry) => entry.cassette.reach);
    assert.equal(rare.length, 1, `seed ${seed}`);
    assert.equal(set[set.length - 1], rare[0]);
    assert.deepEqual(Object.keys(rare[0].cassette.looks), [SIZE]);
    assert.ok(Math.abs(rare[0].cassette.looks[SIZE] - FAR) < 1e-9);
    const seen = set.flatMap((entry) => Object.entries(entry.cassette.looks).map(([locus, copy]) => `${locus}|${copy}`));
    assert.equal(new Set(seen).size, seen.length, "a look repeats");
    assert.ok(set.length - 1 >= 3 && set.length - 1 <= 5);
    for (const entry of set.slice(0, -1)) assert.ok(num(entry.cassette.looks[SIZE] ?? 0.2) <= 0.33 + 1e-9, "no ordinary cassette past big");
  }
});

test("a young grown with the rare cassette has one copy past big and reads halfway; the stamp keeps it", () => {
  const rare = realmCassettes(frame, 1, { rare: true }).at(-1).cassette;
  const a = podGenome(frame, 11), b = podGenome(frame, 12);
  const kid = cross(frame, { id: 1, genome: a }, { id: 2, genome: b }, { rng: rng("k") });
  const g = writeCassette(frame, { genome: kid, state: "shelf" }, rare, 1).genome;
  assert.deepEqual(checkGenome(frame, g), []);
  const copies = g.loci[SIZE].map(num);
  assert.equal(copies.filter((v) => v > 0.33 + 1e-9).length, 1);
  assert.ok(Math.abs(Math.max(...copies) - FAR) < 1e-9);
  const shown = (copies[0] + copies[1]) / 2;
  assert.ok(shown < FAR && shown > Math.min(...copies) - 1e-9);
  const dec = decodeStampCode(stampCode(frame, g, ["coat", "face", "shape", "legs-tail"]));
  assert.deepEqual(dec.genome.copies[SIZE].map(num), g.loci[SIZE].map(num));
});

test("words: both copies past big read \"past big\"; one copy and every wild look read as before", async () => {
  const { lookOf } = await import("../../species/framework/describe.mjs");
  const trait = frame.chapters.flatMap((c) => c.traits).find((t) => t.id === "signature-size"), g = podGenome(frame, 11);
  const read = (c) => { g.loci[SIZE] = c; return lookOf(frame, trait, g); };
  assert.equal(read([FAR, FAR]), "past big"); assert.equal(read(["far", "far"]), "past big");
  assert.equal(read([0.33, 0.33]), "big"); assert.equal(read([0.2, 0.2]), "small");
  assert.equal(read([FAR, 0.2]), read([0.28125, 0.28125]));
});

test("nothing that exists moves: a wild Loika is a frame 8 genome on the old steps, and only a copy past big stamps on frame 10", async () => {
  const { stampFrameOf } = await import("../src/genome.mjs");
  const { genomeString, decodeGenomeString } = await import("../../genome-stamp/src/string.mjs");
  const g = wildGenome(frame, 3, 7);
  assert.equal(g.frameVersion, 8);
  assert.equal(stampFrameOf(frame, g).version, 8);
  assert.ok(g.loci[SIZE].every((c) => typeof c === "string" || stepOf(gridLocus(size, 8), c) >= 0), "on the old grid");
  const far = { ...g, loci: { ...g.loci, [SIZE]: [0.363051, 0.33] } };
  assert.equal(stampFrameOf(frame, far).version, 10);
  assert.deepEqual(checkGenome(frame, far), []);
  const sf = stampFrameOf(frame, far), copies = Object.fromEntries(sf.heritable.map((l) => [l.id, far.loci[l.id]])), back = decodeGenomeString(genomeString(sf, { copies }));
  assert.ok(back.ok, back.reason); assert.deepEqual(back.genome.copies[SIZE].map(num), [0.363051, 0.33]);
});

for (const [id, spec] of Object.entries(kinds)) test(`${id} has the same reach on its Signature size: one rare cassette, far, last; its wild range and its frame 8 stay as they were`, async () => {
  const { stampFrameOf } = await import("../src/genome.mjs");
  assert.equal(spec.frameVersion, 8); assert.equal(spec.gridFrame, 10);
  assert.deepEqual(scaleBounds(spec, SIZE).wild, [0.2, 0.33]);
  for (let seed = 1; seed <= 60; seed++) {
    assert.ok(!realmCassettes(spec, seed).some((entry) => entry.cassette.reach), "held back by default");
    const rare = realmCassettes(spec, seed, { rare: true }).filter((entry) => entry.cassette.reach);
    assert.equal(rare.length, 1, `seed ${seed}`); assert.ok(Math.abs(rare[0].cassette.looks[SIZE] - FAR) < 1e-9);
  }
  const g = wildGenome(spec, 3, 7);
  assert.equal(stampFrameOf(spec, g).version, 8);
  assert.equal(stampFrameOf(spec, { ...g, loci: { ...g.loci, [SIZE]: [FAR, 0.33] } }).version, 10);
});
