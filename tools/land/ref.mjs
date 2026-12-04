// The land checker's helper (docs/land-maker-port.md, rule 7): opens the reference's modules from a tree, names the seeds, compares what
// the port makes with what the reference makes, and prints one line a module.
// The tree is the environment's LAND_REF, else .scratch/refx of this repo (the reference commit f901589 unpacked read-only by
// parity/ref-unpack.sh). Nothing here writes into it.
// A comparison answers null when equal, else the first place the two differ: { key, index } (key a path of
// record keys, index a position in an array, or -1).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SET_SEEDS } from '../../src/data/sets.mjs';
import { canon } from '../canon.mjs';


export function ref_root() {
  return process.env.LAND_REF || new URL('../../.scratch/refx', import.meta.url).pathname;
}

// The reference's modules as the baker reads them: the realm, the format's reader and baked form, the
// page's world logic, and the set's tiles and tables.
export async function openReference(ref = ref_root()) {
  const prefix = ref.replace(/\/$/, '') + '/prototypes/';
  const w7 = await import(pathToFileURL(prefix + 'exploration/src/gen7/world7.mjs').href);
  const fmt = await import(pathToFileURL(prefix + 'places/src/format/read.mjs').href);
  const baked = await import(pathToFileURL(prefix + 'places/src/format/baked.mjs').href);
  const world = await import(pathToFileURL(prefix + 'exploration/src/logic/world.mjs').href);
  const bytes = (name) => new Uint8Array(readFileSync(prefix + 'places/baked/' + name));
  const ts = fmt.readTileSet(bytes('ninja-test.mbtiles'));
  const terrains = JSON.parse(readFileSync(prefix + 'places/baked/terrain.json', 'utf8')).terrains;
  const desc = w7.reviveLayers(JSON.parse(readFileSync(prefix + 'exploration/art/gen7/layers.json', 'utf8')));
  return { w7, baked, fmt, world, ts, ctx: { ts, terrains, desc } };
}

// The seeds a checker runs: every one of the set with all, else the few that cover what the first three of the set missed
// (runs/rewrite-land-review-2/final.md, H5: seven mutations died only on more seeds).
// Seed 1 stays in every list: most mutations die on it. Seeds 31 and 68 make ten rounds of the region where seed 1 makes one. The others
// are the first seed each of those mutations died on in the 48:
// realm-2 the cut input's lift (4) and seat (23), roads BR_GAP (6), levels-1 dropSmall's SMALL (15), decor DISP (9), region
// G2_MIN_COMP_PCT (61) and STRANDED_MAX_PCT (24).
const OTHER_SEEDS = [1, 31, 68];
const DEFAULT_SEEDS = {
  'realm-2': [1, 4, 23],
  roads: [1, 6],
  'levels-1': [1, 15],
  decor: [1, 9],
  region: [1, 24, 31, 61, 68],
  // None of the seven died in levels-2, and one seed of it costs about 7 minutes (measured on 3 seeds: cache 122 s, stages 653 s, the
  // per-seed part about 370 s): the other 47 are the weekly run.
  'levels-2': [1],
  // The terrain checkers build whole windows in the reference with its taps on: terrain-1 about 40 s a seed, terrain-2 about 30 s,
  // terrain-3 about 200 s (measured on 3 seeds). Seed 1 is in each (most mutations die on it);
  // terrain-2 adds 31 (the second of OTHER_SEEDS).
  // passes and passes-2 take the three of OTHER_SEEDS (about 19 s each).
  'terrain-1': [1],
  'terrain-2': [1, 31],
  'terrain-3': [1],
};
export function seeds_of(all, module) {
  return all ? SET_SEEDS.slice() : (DEFAULT_SEEDS[module] || OTHER_SEEDS).slice();
}

const F64 = new Float64Array(1);
const B64 = new BigUint64Array(F64.buffer);
function bits(x) {
  F64[0] = x;
  return B64[0];
}

// Two doubles by their bits: NaN equals the same NaN, and -0 is not +0.
export function same_double(want, got) {
  return bits(want) === bits(got);
}

// Two arrays of doubles by their bits: null, or { key: '', index } of the first difference (index -1 when the lengths differ).
export function diff_doubles(want, got) {
  if (want.length !== got.length) return { key: '', index: -1 };
  for (let i = 0; i < want.length; i++) if (!same_double(want[i], got[i])) return { key: '', index: i };
  return null;
}

// Two arrays of whole numbers: a double that is not whole is a difference too (Object.is, so -0 and NaN are told apart).
export function diff_ints(want, got) {
  if (want.length !== got.length) return { key: '', index: -1 };
  for (let i = 0; i < want.length; i++) if (!Object.is(want[i], got[i]) || !Number.isInteger(want[i])) return { key: '', index: i };
  return null;
}

// Two plain records through canon: the path of the first key (in sorted order) whose canon text differs, and for an array the index.
export function diff_record(want, got, path = '') {
  if (canon(want) === canon(got)) return null;
  const rec = (x) => x && typeof x === 'object';
  if (!rec(want) || !rec(got) || Array.isArray(want) !== Array.isArray(got)) return { key: path, index: -1 };
  if (Array.isArray(want)) {
    const count = Math.max(want.length, got.length);
    for (let i = 0; i < count; i++) {
      if (i >= want.length || i >= got.length) return { key: path, index: i };
      const difference = diff_record(want[i], got[i], path);
      if (difference) return difference.index >= 0 && difference.key === path ? difference : { key: difference.key, index: i };
    }
    return { key: path, index: -1 };
  }
  const keys = [...new Set([...Object.keys(want), ...Object.keys(got)])].sort();
  for (const k of keys) {
    const sub = path ? path + '.' + k : k;
    if (!(k in want) || !(k in got)) return { key: sub, index: -1 };
    const difference = diff_record(want[k], got[k], sub);
    if (difference) return difference;
  }
  return { key: path, index: -1 };
}

// The line every checker prints last but one: which parts it ran. tools/check-land.sh compares it with its table of the parts each checker
// owes, so a part that did not run fails the gate.
export function parts_line(module, parts) {
  console.log(`${module} parts run: ${parts.join(', ')}`);
}

// What a part prints when the reference copy lacks the exports or taps it needs: a failure, never a skip.
export function missing_taps(module, part) {
  console.log(`${module} ${part}: FAILED, LAND_REF has no exports or taps (make the copy with: bash tools/land/ref-make.sh <dir>)`);
  return 1;
}

// One line a module: "<module>: 48 of 48 seeds equal", or the seed, the key and the index of the first difference. check(seed)
// returns null when equal, else { key, index }.
// Every seed is run, so the count says how many were equal; the line names the first seed that
// differed. Returns the exit code (1 on a difference).
export async function run_module(module, seeds, check) {
  let equal = 0;
  let first = null;
  for (const seed of seeds) {
    const difference = await check(seed);
    if (difference === null || difference === undefined) equal += 1;
    else if (first === null) first = { seed, d: difference };
  }
  if (first === null) {
    console.log(`${module}: ${equal} of ${seeds.length} seeds equal`);
    return 0;
  }
  console.log(`${module}: ${equal} of ${seeds.length} seeds equal; first difference seed ${first.seed}, `
    + `key ${first.d.key || '(whole)'}, index ${first.d.index}`);
  return 1;
}
