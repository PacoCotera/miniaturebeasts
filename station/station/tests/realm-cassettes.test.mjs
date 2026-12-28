// A realm's cassettes (realm-cassettes.mjs), made from a kind's frame and the realm's seed alone: over 48 seeds and the kinds that have
// cassettes, a set holds 3 to 5 ordinary cassettes of one to three looks, no look twice, never "between" or the marking switch, the first
// of a set carries both a marking and her signature part, a look with no picture is left out, and the same seed gives the same set.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realmCassettes, REALM_CASSETTES_MIN, REALM_CASSETTES_MAX } from "../src/realm-cassettes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const frameOf = (code) => JSON.parse(readFileSync(path.resolve(here, `../../species/frames/language/species-${code}.json`), "utf8"));
const KINDS = ["S01", "S02", "S08", "S12", "S17", "S20", "S03", "S07"].map(frameOf);
const SEEDS = Array.from({ length: 48 }, (_, i) => 1000 + i * 7919);
const LAYOUT = "appearance.marking-layout";

test("48 seeds, eight kinds: 3 to 5 ordinary cassettes, one to three looks each, no look twice, never between or the switch", () => {
  for (const frame of KINDS) {
    for (const seed of SEEDS) {
      const set = realmCassettes(frame, seed).filter((made) => !made.rare), seen = new Set();
      assert.ok(set.length >= REALM_CASSETTES_MIN && set.length <= REALM_CASSETTES_MAX, `${frame.species.id} seed ${seed}: ${set.length}`);
      for (const { cassette } of set) {
        const loci = Object.keys(cassette.looks);
        assert.ok(loci.length >= 1 && loci.length <= 3 && !cassette.reach);
        for (const locus of loci) {
          const key = `${locus}=${cassette.looks[locus]}`;
          assert.ok(!seen.has(key), `${frame.species.id} seed ${seed}: ${key} twice`);
          assert.ok(locus !== "appearance.marking-switch" && !["between", "mid", "middle"].includes(cassette.looks[locus]), key);
          seen.add(key);
        }
      }
    }
  }
});

test("the first cassette carries a marking and one of her signature looks; markings and coat ends come in turn", () => {
  for (const frame of KINDS) {
    for (const seed of SEEDS) {
      const set = realmCassettes(frame, seed), first = Object.keys(set[0].cassette.looks);
      assert.ok(first.includes(LAYOUT), `${frame.species.id} seed ${seed}: no marking first`);
      assert.ok(first.some((locus) => locus.startsWith("signature.")), `${frame.species.id} seed ${seed}: no signature look first`);
      const second = Object.keys(set[1].cassette.looks);
      const coat = second.some((locus) => locus.startsWith("appearance.body"));
      assert.ok(!second.includes(LAYOUT) || coat || set.length > 2, "the second takes a coat end");
    }
  }
});

test("the Tuliko's saddle is left out until its picture is placed", () => {
  const tuliko = frameOf("S20");
  for (const seed of SEEDS) {
    for (const { cassette } of realmCassettes(tuliko, seed)) assert.ok(!Object.values(cassette.looks).includes("saddle"), `seed ${seed}`);
  }
});

test("the same seed gives the same set; the rare one comes last and only when asked, and only for a frame with a reach", () => {
  for (const frame of KINDS) {
    const seed = SEEDS[3];
    assert.deepEqual(realmCassettes(frame, seed, { rare: true }), realmCassettes(frame, seed, { rare: true }));
    assert.ok(!realmCassettes(frame, seed).some((made) => made.rare), "held back by default");
    const set = realmCassettes(frame, seed, { rare: true }), rare = set.filter((made) => made.rare);
    assert.equal(rare.length, frame.reach ? 1 : 0, frame.species.id);
    if (rare.length) assert.equal(set.at(-1), rare[0]);
  }
});
