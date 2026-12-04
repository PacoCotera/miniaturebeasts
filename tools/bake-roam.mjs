// Bakes what the world turn's roam asks of a seed (the reference's regionTurn :4040-4050), by the land maker's port: the kind of every
// cell edge (G.edge: 2 a cell, its east side then its south
// side), the gate's cell (a kind-1 creature there goes into the cave) and the realm's creature list as a new game has it (S.cr after
// newWorld: id, kind, cell, in a cave, bold in hundredths, s,
// young). The land, the island and the water of a cell are in realm.json already. One file a
// seed: baked/land/<version>/seeds/<seed>/roam.json.
// Where each key comes from (rewrite-land-page-1-3): `edge` and `gate` are the home region's record (land_region: G.edge, G.gate); `cr` is
// land_life (src/land/life.mjs: genLife5 on the home
// region with the realm seed itself, the home kinds at the newest kind version, as the page's newWorld calls it) with the
// fields it does not carry made by the formulas of
// tools/land/check-hold-2-roam.mjs: id the creature's place in the list from 1, bold hash(seed, 'bold5', kind word, i) % 100 with i
// counting the kind's creatures in the list's order, s 0 and young 0
// (nothing in genLife5 or newWorld sets them; the page sets young only on a creature that arrives in a turn).
//   node tools/bake-roam.mjs [seed ...]     no seeds: all the set's seeds; ROAM_SEEDS_ROOT=<folder of <seed>/
//   folders> writes there instead of the land folder
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { dice_start, dice_str, dice_int, dice_end } from '../src/rules/dice.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { land_life_kinds, land_life_new, land_life } from '../src/land/life.mjs';
import { LIFE_KIND_WORDS, LIFE_KINDS_PER_BIOME } from '../src/land/life-k.mjs';
import { NE } from '../src/land/region-k.mjs';
import { home_region } from '../parity/bake-realm.mjs';
import { portOpen } from './bake-place.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
export const ROAM_FORMAT = 1;
const KIND_VERSION = 3;   // the playtest seeds' kind version (src/data/playtest-seeds.mjs PLAYTEST_BIOME_V)

// The records of the creature list, made once a process.
export function roam_new() {
  return {
    kinds: { n: 0, sp: new Int8Array(LIFE_KINDS_PER_BIOME), hab: new Uint8Array(LIFE_KINDS_PER_BIOME),
      nest: new Uint8Array(LIFE_KINDS_PER_BIOME) },
    life: land_life_new(), seen: new Int32Array(LIFE_KIND_WORDS.length),
  };
}

function bold_of(seed, kind, nth) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'bold5'), kind), nth)) % 100;
}

// The creature list of the seed as rows [id, kind, cell, in a cave, bold, s, young]; the context holds the seed.
export function roam_rows(ctx, seed, rec) {
  const region = home_region(ctx);
  land_life_kinds(region.biome, true, KIND_VERSION, rec.kinds);
  land_life(region, seed, rec.kinds, rec.life);
  rec.seen.fill(0);
  const rows = [];
  for (let at = 0; at < rec.life.n; at++) {
    const kind = rec.life.sp[at];
    rows.push([at + 1, kind, rec.life.c[at], rec.life.cv[at], bold_of(seed, LIFE_KIND_WORDS[kind], rec.seen[kind]++), 0, 0]);
  }
  return rows;
}

// The file's text, and the rows it holds.
export function roam_text(ctx, seed, rec) {
  const region = home_region(ctx);
  const rows = roam_rows(ctx, seed, rec);
  return JSON.stringify({ format: ROAM_FORMAT, seed, gate: region.gate, edge: Array.from(region.edge.subarray(0, NE)), cr: rows }) + '\n';
}

async function main(argv) {
  const seeds = argv.length > 0 ? argv.map(Number) : SET_SEEDS;
  const root = process.env.ROAM_SEEDS_ROOT;
  const env = await portOpen();
  const rec = roam_new();
  for (const seed of seeds) {
    if (env.E.C.seed !== seed) land_ctx(seed, env.E.C);
    const text = roam_text(env.E.C, seed, rec);
    writeFileSync(join(root ? join(root, String(seed)) : join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed)), 'roam.json'), text);
    console.log(JSON.stringify({ seed, creatures: JSON.parse(text).cr.length, bytes: text.length }));
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) await main(process.argv.slice(2));
