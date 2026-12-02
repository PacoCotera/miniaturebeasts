// The land checker's helper (docs/land-maker-port.md, rule 7): opens the reference's modules from a tree, names the seeds, compares what the port makes with what the reference makes, and prints one line a module.
// The tree is the environment's LAND_REF, else .scratch/refx of this repo (the reference commit f901589 unpacked read-only by parity/ref-unpack.sh). Nothing here writes into it.
// A comparison answers null when equal, else the first place the two differ: { key, index } (key a path of record keys, index a position in an array, or -1).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SET_SEEDS } from '../../src/data/sets.mjs';
import { canon } from '../canon.mjs';

const DEFAULT_SEEDS = 3;

export function ref_root() {
  return process.env.LAND_REF || new URL('../../.scratch/refx', import.meta.url).pathname;
}

// The reference's modules as the baker reads them: the realm, the format's reader and baked form, the page's world logic, and the set's tiles and tables.
export async function openReference(ref = ref_root()) {
  const P = ref.replace(/\/$/, '') + '/prototypes/';
  const w7 = await import(pathToFileURL(P + 'exploration/src/gen7/world7.mjs').href);
  const fmt = await import(pathToFileURL(P + 'places/src/format/read.mjs').href);
  const baked = await import(pathToFileURL(P + 'places/src/format/baked.mjs').href);
  const world = await import(pathToFileURL(P + 'exploration/src/logic/world.mjs').href);
  const bytes = (n) => new Uint8Array(readFileSync(P + 'places/baked/' + n));
  const ts = fmt.readTileSet(bytes('ninja-test.mbtiles'));
  const terrains = JSON.parse(readFileSync(P + 'places/baked/terrain.json', 'utf8')).terrains;
  const desc = w7.reviveLayers(JSON.parse(readFileSync(P + 'exploration/art/gen7/layers.json', 'utf8')));
  return { w7, baked, fmt, world, ts, ctx: { ts, terrains, desc } };
}

// The seeds a checker runs: the first three of the set by default, every one with all.
export function seeds_of(all) {
  return all ? SET_SEEDS.slice() : SET_SEEDS.slice(0, DEFAULT_SEEDS);
}

const F64 = new Float64Array(1);
const B64 = new BigUint64Array(F64.buffer);
function bits(x) {
  F64[0] = x;
  return B64[0];
}

// Two doubles by their bits: NaN equals the same NaN, and -0 is not +0.
export function same_double(a, b) {
  return bits(a) === bits(b);
}

// Two arrays of doubles by their bits: null, or { key: '', index } of the first difference (index -1 when the lengths differ).
export function diff_doubles(a, b) {
  if (a.length !== b.length) return { key: '', index: -1 };
  for (let i = 0; i < a.length; i++) if (!same_double(a[i], b[i])) return { key: '', index: i };
  return null;
}

// Two arrays of whole numbers: a double that is not whole is a difference too (Object.is, so -0 and NaN are told apart).
export function diff_ints(a, b) {
  if (a.length !== b.length) return { key: '', index: -1 };
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i]) || !Number.isInteger(a[i])) return { key: '', index: i };
  return null;
}

// Two plain records through canon: the path of the first key (in sorted order) whose canon text differs, and for an array the index.
export function diff_record(a, b, path = '') {
  if (canon(a) === canon(b)) return null;
  const rec = (x) => x && typeof x === 'object';
  if (!rec(a) || !rec(b) || Array.isArray(a) !== Array.isArray(b)) return { key: path, index: -1 };
  if (Array.isArray(a)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i >= a.length || i >= b.length) return { key: path, index: i };
      const d = diff_record(a[i], b[i], path);
      if (d) return d.index >= 0 && d.key === path ? d : { key: d.key, index: i };
    }
    return { key: path, index: -1 };
  }
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  for (const k of keys) {
    const sub = path ? path + '.' + k : k;
    if (!(k in a) || !(k in b)) return { key: sub, index: -1 };
    const d = diff_record(a[k], b[k], sub);
    if (d) return d;
  }
  return { key: path, index: -1 };
}

// One line a module: "<module>: 48 of 48 seeds equal", or the seed, the key and the index of the first difference. check(seed) returns null when equal, else { key, index }.
// Every seed is run, so the count says how many were equal; the line names the first seed that differed. Returns the exit code (1 on a difference).
export async function run_module(module, seeds, check) {
  let equal = 0;
  let first = null;
  for (const seed of seeds) {
    const d = await check(seed);
    if (d === null || d === undefined) equal += 1;
    else if (first === null) first = { seed, d };
  }
  if (first === null) {
    console.log(`${module}: ${equal} of ${seeds.length} seeds equal`);
    return 0;
  }
  console.log(`${module}: ${equal} of ${seeds.length} seeds equal; first difference seed ${first.seed}, key ${first.d.key || '(whole)'}, index ${first.d.index}`);
  return 1;
}
