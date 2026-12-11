// A realm's cassettes (realm-cassettes.mjs): over 48 seeds, no realm repeats a look, every cassette has an owner among the
// realm's wild ones, the set is the same for the same seed, and the rarest look is on the first cassette.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, markedLoika, wildGenome } from "../src/genome.mjs";
import { realmCassettes, rankedLooks, REALM_CASSETTES_MIN, REALM_CASSETTES_MAX } from "../src/realm-cassettes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const frame = JSON.parse(readFileSync(path.resolve(here, "../../species/frames/language/species-S01.json"), "utf8"));
setFrames([frame]);
// The wild Loika of a baked realm (the seed's creatures.json); the 48 seeds below draw their genomes from these ids.
const baked = JSON.parse(readFileSync(path.resolve(here, "../../../baked/seeds/20/creatures.json"), "utf8"));
const IDS = [...new Set(Object.values(baked.places).flatMap((p) => p.loika))].sort((a, b) => a - b);
const SEEDS = Array.from({ length: 48 }, (_, i) => 1000 + i * 7919);

test("48 realms: 3 to 5 cassettes, no look twice, one to three looks each, owners wild ones of the realm, all different", () => {
  for (const seed of SEEDS) {
    const set = realmCassettes(frame, seed, IDS, markedLoika(seed, IDS));
    assert.ok(set.length >= REALM_CASSETTES_MIN && set.length <= REALM_CASSETTES_MAX, `seed ${seed}: ${set.length}`);
    const seen = new Set();
    for (const { owner, cassette } of set) {
      assert.ok(IDS.includes(owner), `seed ${seed}: owner ${owner}`);
      const ids = Object.keys(cassette.looks);
      assert.ok(ids.length >= 1 && ids.length <= 3 && !cassette.reach);
      for (const id of ids) {
        const key = `${id}=${cassette.looks[id]}`;
        assert.ok(!seen.has(key), `seed ${seed}: ${key} twice`);
        seen.add(key);
      }
    }
    assert.equal(new Set(set.map((c) => c.owner)).size, set.length, `seed ${seed}: an owner twice`);
  }
});

test("the same seed gives the same set; a look nobody in the realm carries comes before one most carry", () => {
  const seed = SEEDS[3], mark = markedLoika(seed, IDS);
  assert.deepEqual(realmCassettes(frame, seed, IDS, mark), realmCassettes(frame, seed, IDS, mark));
  const genomes = IDS.map((id) => wildGenome(frame, seed, id, mark));
  const ranked = rankedLooks(frame, seed, genomes);
  const n = (l) => genomes.filter((g) => g.loci[l.locus].includes(l.copy)).length;
  for (let i = 1; i < ranked.length; i++) assert.ok(n(ranked[i - 1]) <= n(ranked[i]));
  const first = realmCassettes(frame, seed, IDS, mark)[0].cassette.looks;
  assert.ok(Object.entries(first).some(([locus, copy]) => locus === ranked[0].locus && copy === ranked[0].copy));
});
