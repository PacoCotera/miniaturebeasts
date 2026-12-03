// The land checker for the region and the realm whole (docs/land-maker-port.md, rule 7; job rewrite-land-region-1).
// It runs the reference's realm7(seed) and the port's land_realm7 and compares `rounds`, every key of the realm (doubles by their bits;
// the stairs, features, destinations, trails with their
// lists, kinds, ends, forks, hubs, bridges; no times) and every key of each of the 25 regions, whole. Two runs of the port:
//   1. with the reference's own realm, regions, features and probes laid in: every regionAt call of the reference (a round's, a rim
// region's piece attempts) is made again by land_region on the
//      realm of that call; and from the regions as the coast left them (the tap at attachStairs) the port makes the stairs, the
// features, the trails and the piece pass (land_realm7_trails),
//      so a difference there is the port's; the edge model (softGround, bankEdges, sideKind, canStepIn, stairPos) is run on every region;
//   2. all the way from the seed (land_realm7).
// The tap lines are in the private copy at LAND_REF (rule 7): at the head of regionAt and of attachStairs in gen7/region.mjs,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('regionAt', realm, ax, ay, pt);   and   if (globalThis.LAND_TAP)
// globalThis.LAND_TAP('attachStairs', R);
// usage: LAND_REF=<private copy> node tools/land/check-region.mjs [--all | --stress]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_record, diff_doubles } from './ref.mjs';
import { NR, SLOT_COUNT, ATLAS } from '../../src/land/realm-k.mjs';
import { land_realm } from '../../src/land/realm.mjs';
import { land_realm7_new, land_realm7, land_realm7_trails } from '../../src/land/realm-whole.mjs';
import { land_region } from '../../src/land/region.mjs';
import { land_region_new } from '../../src/land/region-rec.mjs';
import { edge_work_new, soft_ground, bank_edges, side_kind, can_step_in, stair_pos, SK_WORDS, BANK_NONE } from '../../src/land/edge.mjs';
import { view_region, view_realm, REALM_DOUBLES } from './check-region-view.mjs';
import { lay_region, lay_realm_for_region } from './check-region-lay.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';
const LOGIC = '/prototypes/exploration/src/logic/';
const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));
// Seeds outside the 48 whose rim regions fail their first attempt (the retry loop of region-coast.mjs runs: 11 attempts each on 13, 29, 36 and 62) or that
// need many rounds (173: 16); no seed of the 48 reaches the retry, so --stress is the only run that does.
const STRESS_SEEDS = [13, 29, 36, 62, 173];
const SIDE_WORDS =['up', 'right', 'down', 'left'];

function plain(x) {
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (x instanceof Set) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).map((k) => [k, plain(x[k])]));
  return x;
}

async function open_ref() {
  const root = ref_root().replace(/\/$/, '');
  return { region: await import(pathToFileURL(root + GEN7 + 'region.mjs').href), world: await import(pathToFileURL(root + LOGIC + 'world.mjs').href) };
}

// ---- the taps ----

const same_bytes = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;

// The realm a regionAt call reads, as a clone; the last clone is kept when nothing changed.
function realm_snap(realm, last) {
  const keys = ['land', 'ford', 'level', 'wkind', 'tries'];
  if (last && keys.every((k) => same_bytes(last[k], realm[k])) && (last.coast === null ? !realm.coast : realm.coast && same_bytes(last.coast, realm.coast))) return last;
  const snap = { seed: realm.seed, slotBiome: realm.slotBiome.slice(), coast: realm.coast ? realm.coast.slice() : null };
  for (const k of keys) snap[k] = realm[k].slice();
  return snap;
}

function tap_realm(gen, seed) {
  const calls = [];
  let last = null;
  let at = null;
  globalThis.LAND_TAP = (name, a, b, c, d) => {
    if (name === 'regionAt') {
      last = realm_snap(a, last);
      calls.push({ snap: last, ax: b, ay: c, pt: d });
    } else if (name === 'attachStairs') {
      const re = a.realm;
      at = { regions: structuredClone(a.regions), tries: re.tries.slice(), J: gen.region.featureInput(a), land: re.land.slice(), wkind: re.wkind.slice(), ford: re.ford.slice(), level: re.level.slice(), e0: re.e0.slice() };
    }
  };
  const R = gen.region.realm7(seed);
  globalThis.LAND_TAP = null;
  return { R, calls, at };
}

// ---- the comparisons ----

const fail = (key, index = -1) => ({ key, index });

function with_prefix(d, prefix) {
  return d ? { key: prefix + (d.key ? '.' + d.key : ''), index: d.index } : null;
}

function check_calls(gen, calls, W) {
  const PR = { seed: 0, tries: new Uint8Array(SLOT_COUNT), slot_biome: new Int8Array(SLOT_COUNT), land: new Uint8Array(NR), wkind: new Uint8Array(NR), ford: new Uint8Array(NR), level: new Uint8Array(NR), coast: null, coast_on: 0 };
  const G = land_region_new();
  const ring = W.realm.coast;
  for (let i = 0; i < calls.length; i++) {
    const { snap, ax, ay, pt } = calls[i];
    const want = plain(gen.region.regionAt({ ...snap }, ax, ay, pt));
    lay_realm_for_region(PR, snap, ring);
    const got = plain(view_region(land_region(PR, ax, ay, pt, G)));
    const d = diff_record(want, got);
    if (d) return with_prefix(d, `regionAt call ${i} slot ${ay * ATLAS + ax} pt ${pt}`);
  }
  return null;
}

function check_arrays(want, got, keys, prefix) {
  for (const k of keys) {
    const d = diff_record(plain(want[k]), plain(got[k]));
    if (d) return with_prefix(d, prefix + '.' + k);
  }
  return null;
}

const REALM_KEYS = ['seed', 'tries', 'slotBiome', 'land', 'wkind', 'ford', 'level', 'cuts', 'coast', 'stairs', 'features', 'destinations', 'featureStats', 'roads'];

function clean_realm(realm) {
  const o = {};
  for (const k of REALM_KEYS) o[k] = plain(realm[k]);
  for (const k of Object.keys(o.roads.stats)) if (k.startsWith('t_') || k === 'msRoads' || k === 'msPieces') delete o.roads.stats[k];
  return o;
}

function check_regions(R, W) {
  for (let s = 0; s < SLOT_COUNT; s++) {
    const d = diff_record(plain(R.regions[s]), plain(view_region(W.regions[s])));
    if (d) return with_prefix(d, `region ${s}`);
  }
  return null;
}

function check_realm(R, W, keys) {
  const want = clean_realm(R.realm);
  const got = view_realm(W);
  for (const k of keys) {
    const d = diff_record(want[k], plain(got[k]));
    if (d) return with_prefix(d, `realm.${k}`);
  }
  return null;
}

function check_doubles(R, W) {
  for (const k of REALM_DOUBLES) {
    const d = diff_doubles(R.realm[k], W.realm[k]);
    if (d) return fail(`realm.${k}`, d.index);
  }
  return null;
}

// Mode 2: all the way from the seed.
function check_whole(R, W, seed) {
  land_realm7(seed, W);
  if (R.rounds !== W.rounds) return fail('rounds', W.rounds);
  return check_doubles(R, W) || check_realm(R, W, REALM_KEYS) || check_regions(R, W);
}

// Mode 1, the trails: the reference's regions as the coast left them laid in, the features, the probes and the piece pass the port's.
function check_laid(R, at, W, seed) {
  land_realm(seed, at.tries, W.realm);
  for (const k of ['land', 'wkind', 'ford', 'level']) W.realm[k].set(at[k]);
  W.realm.e0.set(at.e0);
  W.realm.coast_on = 1;
  for (let s = 0; s < SLOT_COUNT; s++) lay_region(W.regions[s], at.regions[s]);
  land_realm7_trails(seed, W);
  const d = check_arrays(at.J, W.X.fi, ['level', 'ford', 'land', 'stair', 'walk', 'comp', 'coast', 'wkind', 'E', 'e0', 'acc', 'down'], 'featureInput');
  return d || check_realm(R, W, ['stairs', 'features', 'destinations', 'featureStats', 'roads']) || check_regions(R, W);
}

// The edge model on the final regions: soft ground, banks, the side of every cell, canStepIn, stairPos.
function check_edge(gen, R) {
  const EW = edge_work_new();
  const P = land_region_new();
  const wade = new Uint8Array(320);
  const scree = new Uint8Array(640);
  const bank = new Uint8Array(640);
  const { softGround, bankEdges, sideKind, canStepIn, stairPos } = gen.world;
  for (let s = 0; s < SLOT_COUNT; s++) {
    const G = R.regions[s];
    lay_region(P, G);
    const soft = softGround(G, R.seed);
    soft_ground(P, R.seed, P.biome, EW, wade, scree);
    if (!same_bytes(soft.wade, wade)) return fail(`softGround ${s}.wade`);
    if (!same_bytes(soft.scree, scree)) return fail(`softGround ${s}.scree`);
    const d = edge_cells(G, P, soft, { wade, scree }, { sideKind, canStepIn }, s);
    if (d) return d;
    P.gen = 6;
    bank_edges(P, R.seed, EW, bank);
    P.gen = 7;
    if (!same_bytes(bankEdges({ ...G, gen: 6 }, R.seed), bank)) return fail(`bankEdges ${s}`);
  }
  for (let i = 0; i < 640; i += 7) if (stairPos(R.seed, i, 28) !== stair_pos(R.seed, i, 28) || stairPos(R.seed, i, 31) !== stair_pos(R.seed, i, 31)) return fail('stairPos', i);
  return null;
}

function edge_cells(G, P, soft, sg, fns, s) {
  G.soft = soft;
  P.wade = sg.wade;
  P.scree = sg.scree;
  for (let c = 0; c < 320; c++) {
    for (let k = 0; k < 4; k++) {
      if (SK_WORDS[side_kind(P, c, k)] !== fns.sideKind(G, c, SIDE_WORDS[k])) return fail(`sideKind ${s}`, c * 4 + k);
      const x = (c % 16) + [0, 1, 0, -1][k];
      const y = ((c / 16) | 0) + [-1, 0, 1, 0][k];
      if (x < 0 || y < 0 || x >= 16 || y >= 20) continue;
      for (const sure of [0, 1]) {
        if (can_step_in(P, c, k, sure, BANK_NONE) !== fns.canStepIn(G, c, SIDE_WORDS[k], sure ? { sure: true } : {})) return fail(`canStepIn ${s} sure ${sure}`, c * 4 + k);
      }
    }
  }
  P.wade = null;
  P.scree = null;
  delete G.soft;
  return null;
}

async function main() {
  const gen = await open_ref();
  const seeds = process.argv.includes('--stress') ? STRESS_SEEDS : seeds_of(process.argv.includes('--all'), 'region');
  const WA = land_realm7_new(RULE);
  const WB = land_realm7_new(RULE);
  const laid = new Map();
  const whole = new Map();
  const rounds = [];
  for (const seed of seeds) {
    const { R, calls, at } = tap_realm(gen, seed);
    if (!at || calls.length === 0) {
      console.log('no tap fired: LAND_REF must be a private copy with the two tap lines (bash tools/land/ref-make.sh <dir>; now ' + ref_root() + ')');
      process.exit(2);
    }
    rounds.push(`${seed}:${R.rounds}`);
    laid.set(seed, check_calls(gen, calls, WA) || check_laid(R, at, WA, seed) || check_edge(gen, R));
    whole.set(seed, check_whole(R, WB, seed));
  }
  const log = console.log;
  const a = await run_module('region (the reference realm laid in)', seeds, (seed) => laid.get(seed));
  const b = await run_module('region', seeds, (seed) => whole.get(seed));
  log('rounds a seed: ' + rounds.join(' '));
  parts_line('region', ['laid', 'whole']);
  process.exit(a || b);
}

main();
