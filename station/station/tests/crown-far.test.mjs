// Room past "big" on the Loika's crown (crown-far-1): the catalogue's far allele (1.20) is known from frame version 10 only, so every older frame, blend step and stamp reads as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCI, reachRange, gridLocus, stepValue, stepOf, alleleIds, digestAt } from "../../species/framework/catalogue.mjs";
import { setFrames, podGenome } from "../src/genome.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { FRAMES_LIST } from "../../genome-stamp/src/frames.mjs";
import { stampCode, decodeStampCode } from "../../genome-stamp/src/codec.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const plain = JSON.parse(readFileSync(path.resolve(here, "../../species/frames/language/species-S01.json"), "utf8"));
const CROWN = "growth.crown-height-ratio", crown = LOCI.get(CROWN);

test("the catalogue holds far (1.20) from frame version 10; no older frame knows it; older digests do not move", () => {
  assert.deepEqual(alleleIds(CROWN, 9), ["low", "high"]);
  assert.deepEqual(alleleIds(CROWN, 10), ["low", "high", "far"]);
  assert.equal(crown.alleles.find((a) => a.id === "far").value, 1.2);
  assert.equal(digestAt(9).slice(0, 12), "ae6bf810ca4e");   // frame 9's digest, as on main before this change
  assert.notEqual(digestAt(10), digestAt(9));
});

test("the blend grid of an older frame is the old one, step for step; a frame of version 10 has the wider grid", () => {
  const old = gridLocus(crown, 8), wide = gridLocus(crown, 10);
  assert.equal(stepValue(old, 0), 0.45); assert.equal(stepValue(old, 59), 1.05);
  assert.equal(stepValue(wide, 59), 1.2); assert.equal(stepOf(wide, 1.2), 59);
  assert.equal(stepOf(old, 1.2), -1);
});

test("reachRange: no room past 1.05 for an older frame; room up to 1.20 with a high reach on the wider grid", () => {
  assert.deepEqual(reachRange(gridLocus(crown, 8), ["low", "high"], { high: 0.25 }), [0.45, 1.05]);
  const [lo, hi] = reachRange(crown, ["low", "high"], { high: 0.25 });
  assert.equal(lo, 0.45); assert.ok(Math.abs(hi - 1.2) < 1e-9, String(hi));
  assert.deepEqual(reachRange(crown, ["low", "high"], undefined), [0.45, 1.05]);
});

test("a stamp of a frame of version 10 round-trips a crown at 1.20 (both copies, and one halfway); the old frames still decode on the old grid", () => {
  const s01 = FRAMES_LIST.find((f) => f.species === 1 && f.version === 6);   // the newest Loika frame that carries the crown open in the stamp registry
  const f10 = structuredClone(s01); f10.version = 10;
  const l = f10.heritable.find((x) => x.id === CROWN); assert.ok(l, "the stamp frame carries the crown");
  l.alleles = [...l.alleles, "far"]; l.values = [...l.values, 1.2];
  const frames = new Map([[`1.10`, f10], [`1.${s01.version}`, s01]]);
  const lookup = (sp, v) => frames.get(`${sp}.${v}`) ?? null;
  const g = { species: 1, version: 10, copies: Object.fromEntries(f10.heritable.map((x) => [x.id, x.copies === 1 ? [x.alleles[0]] : [x.alleles[0], x.alleles[0]]])) };
  const half = stepValue(gridLocus(crown, 10), 33);
  for (const pair of [[1.2, 1.2], [1.2, half], ["far", "far"]]) {
    g.copies[CROWN] = pair;
    const back = decodeStampCode(stampCode(f10, g), lookup);
    assert.ok(back.ok !== false, JSON.stringify(back).slice(0, 200));
    assert.deepEqual((back.genome ?? back).copies[CROWN].map((c) => (c === "far" ? 1.2 : c)), pair.map((c) => (c === "far" ? 1.2 : c)));
  }
  // an older frame: the same value 1.05 is the same step as before
  const g8 = { species: 1, version: s01.version, copies: Object.fromEntries(s01.heritable.map((x) => [x.id, x.copies === 1 ? [x.alleles[0]] : [x.alleles[0], x.alleles[0]]])) };
  g8.copies[CROWN] = [0.45, stepValue(gridLocus(crown, 8), 30)];
  const b8 = decodeStampCode(stampCode(s01, g8), lookup);
  assert.deepEqual((b8.genome ?? b8).copies[CROWN], g8.copies[CROWN]);
});

test("no wild Loika holds a crown value past 1.05 over 200 seeds", () => {
  const fr = structuredClone(plain); setFrames([fr]);
  for (let i = 1; i <= 200; i++) for (const c of podGenome(fr, i).loci[CROWN]) {
    const v = typeof c === "number" ? c : LOCI.get(CROWN).alleles.find((a) => a.id === c).value;
    assert.ok(v <= 1.05 + 1e-9 && v >= 0.45 - 1e-9, `${i}: ${c}`);
  }
});
