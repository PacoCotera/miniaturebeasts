// land_life (src/land/life.mjs) against the creature lists of baked/land/<version>/seeds/<seed>/roam.json (what the page's newWorld
// puts in S.cr: genLife5 on the home region with the realm seed itself, at the newest kind version), field by field for the 48 seeds. A
// row of roam.json is [id, sp, c, cv, bold in hundredths, s, young]. land_life gives sp, c and
// cv; the id, bold, s and young are what the page adds or the hash gives:
//   id     the creature's place in the list, from 1 (genLife5's last line: cr.forEach((x, i) => { x.id = i + 1; }))
//   bold   hash(seed, 'bold5', kind word, i) % 100, i counting a kind's creatures in the list's order (genLife5's `mine`)
//   s, young   0 for every creature: genLife5 sets s: 0 and nothing in newWorld sets young (index.html:4081
//   sets it on a creature that arrives in a turn)
// usage: node tools/land/check-hold-2-roam.mjs [seed ...]     no seeds: the set's 48; prints a line a seed and a total of the fields
// that differ
import { readFileSync } from 'node:fs';
import { dice_start, dice_str, dice_int, dice_end } from '../../src/rules/dice.mjs';
import { SET_SEEDS, SET_LAND_VERSION } from '../../src/data/sets.mjs';
import { land_life_kinds, land_life_new, land_life } from '../../src/land/life.mjs';
import { LIFE_KIND_WORDS } from '../../src/land/life-k.mjs';
import { land_ctx } from '../../src/land/ctx.mjs';
import { ctx_new } from '../../src/land/ctx-fixture.test.mjs';

const HOME = 12;   // the centre slot (2, 2) of the atlas
const KPB = 4;
const FIELDS = ['id', 'sp', 'c', 'cv', 'bold', 's', 'young'];
const KIND_VERSION = 3;

function bold_of(seed, kind, i) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'bold5'), kind), i)) % 100;
}

function roam_of(seed) {
  const url = new URL(`../../baked/land/${SET_LAND_VERSION}/seeds/${seed}/roam.json`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8')).cr;
}

// The list the port gives, as rows of the same seven fields: what land_life says, and what the formulas above add.
function port_rows(seed, ctx) {
  const kinds = { n: 0, sp: new Int8Array(KPB), hab: new Uint8Array(KPB), nest: new Uint8Array(KPB) };
  const life = land_life_new();
  land_life_kinds(ctx.W.regions[HOME].biome, true, KIND_VERSION, kinds);
  land_life(ctx.W.regions[HOME], seed, kinds, life);
  const rows = [];
  const seen = new Int32Array(KPB * 32);
  for (let i = 0; i < life.n; i++) {
    seen[life.sp[i]]++;
    rows.push([i + 1, life.sp[i], life.c[i], life.cv[i], bold_of(seed, LIFE_KIND_WORDS[life.sp[i]], seen[life.sp[i]] - 1), 0, 0]);
  }
  return rows;
}

// The fields that differ, by field name: how many creatures differ in each, and a count of the lists' lengths when they differ.
function diff_rows(want, got) {
  const differences = { length: want.length === got.length ? 0 : 1 };
  for (const field of FIELDS) differences[field] = 0;
  for (let i = 0; i < Math.min(want.length, got.length); i++) {
    FIELDS.forEach((field, k) => {
      if (want[i][k] !== got[i][k]) differences[field]++;
    });
  }
  return differences;
}

function main() {
  const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : SET_SEEDS;
  const ctx = ctx_new();
  let bad = 0;
  for (const seed of seeds) {
    land_ctx(seed, ctx);
    const want = roam_of(seed);
    const differences = diff_rows(want, port_rows(seed, ctx));
    const wrong = Object.values(differences).reduce((sum, value) => sum + value, 0);
    bad += wrong > 0 ? 1 : 0;
    console.log(`seed ${seed}: ${want.length} creatures, ${wrong === 0 ? 'all fields equal' : 'differ ' + JSON.stringify(differences)}`);
  }
  console.log(`roam: ${seeds.length - bad} of ${seeds.length} seeds equal`);
  process.exitCode = bad === 0 ? 0 : 1;
}

main();
