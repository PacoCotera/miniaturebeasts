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
// Seeds outside the 48 whose rim regions fail their first attempt (the retry loop of region-coast.mjs runs:
// 11 attempts each on 13, 29, 36 and 62) or that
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
  return { region: await import(pathToFileURL(root + GEN7 + 'region.mjs').href),
    world: await import(pathToFileURL(root + LOGIC + 'world.mjs').href) };
}

// ---- the taps ----

const same_bytes = (left, right) => Buffer.compare(Buffer.from(left.buffer, left.byteOffset, left.byteLength),
  Buffer.from(right.buffer, right.byteOffset, right.byteLength)) === 0;

// The realm a regionAt call reads, as a clone; the last clone is kept when nothing changed.
function realm_snap(realm, last) {
  const keys = ['land', 'ford', 'level', 'wkind', 'tries'];
  if (last && keys.every((k) => same_bytes(last[k], realm[k]))
    && (last.coast === null ? !realm.coast : realm.coast && same_bytes(last.coast, realm.coast))) return last;
  const snap = { seed: realm.seed, slotBiome: realm.slotBiome.slice(), coast: realm.coast ? realm.coast.slice() : null };
  for (const k of keys) snap[k] = realm[k].slice();
  return snap;
}

function tap_realm(gen, seed) {
  const calls = [];
  let last = null;
  let at = null;
  globalThis.LAND_TAP = (name, tapped, slot_x, slot_y, point) => {
    if (name === 'regionAt') {
      last = realm_snap(tapped, last);
      calls.push({ snap: last, ax: slot_x, ay: slot_y, pt: point });
    } else if (name === 'attachStairs') {
      const re = tapped.realm;
      at = { regions: structuredClone(tapped.regions), tries: re.tries.slice(), J: gen.region.featureInput(tapped), land: re.land.slice(),
        wkind: re.wkind.slice(), ford: re.ford.slice(), level: re.level.slice(), e0: re.e0.slice() };
    }
  };
  const realm = gen.region.realm7(seed);
  globalThis.LAND_TAP = null;
  return { R: realm, calls, at };
}

// ---- the comparisons ----

const fail = (key, index = -1) => ({ key, index });

function with_prefix(difference, prefix) {
  return difference ? { key: prefix + (difference.key ? '.' + difference.key : ''), index: difference.index } : null;
}

function check_calls(gen, calls, world) {
  const PR = { seed: 0, tries: new Uint8Array(SLOT_COUNT), slot_biome: new Int8Array(SLOT_COUNT), land: new Uint8Array(NR),
    wkind: new Uint8Array(NR), ford: new Uint8Array(NR), level: new Uint8Array(NR), coast: null, coast_on: 0 };
  const region = land_region_new();
  const ring = world.realm.coast;
  for (let i = 0; i < calls.length; i++) {
    const { snap, ax, ay, pt } = calls[i];
    const want = plain(gen.region.regionAt({ ...snap }, ax, ay, pt));
    lay_realm_for_region(PR, snap, ring);
    const got = plain(view_region(land_region(PR, ax, ay, pt, region)));
    const difference = diff_record(want, got);
    if (difference) return with_prefix(difference, `regionAt call ${i} slot ${ay * ATLAS + ax} pt ${pt}`);
  }
  return null;
}

function check_arrays(want, got, keys, prefix) {
  for (const k of keys) {
    const difference = diff_record(plain(want[k]), plain(got[k]));
    if (difference) return with_prefix(difference, prefix + '.' + k);
  }
  return null;
}

const REALM_KEYS = ['seed', 'tries', 'slotBiome', 'land', 'wkind', 'ford', 'level', 'cuts', 'coast', 'stairs', 'features', 'destinations',
  'featureStats', 'roads'];

function clean_realm(realm) {
  const copy = {};
  for (const k of REALM_KEYS) copy[k] = plain(realm[k]);
  for (const k of Object.keys(copy.roads.stats)) if (k.startsWith('t_') || k === 'msRoads' || k === 'msPieces') delete copy.roads.stats[k];
  return copy;
}

function check_regions(ref_realm, world) {
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const difference = diff_record(plain(ref_realm.regions[slot]), plain(view_region(world.regions[slot])));
    if (difference) return with_prefix(difference, `region ${slot}`);
  }
  return null;
}

function check_realm(ref_realm, world, keys) {
  const want = clean_realm(ref_realm.realm);
  const got = view_realm(world);
  for (const k of keys) {
    const difference = diff_record(want[k], plain(got[k]));
    if (difference) return with_prefix(difference, `realm.${k}`);
  }
  return null;
}

function check_doubles(ref_realm, world) {
  for (const k of REALM_DOUBLES) {
    const difference = diff_doubles(ref_realm.realm[k], world.realm[k]);
    if (difference) return fail(`realm.${k}`, difference.index);
  }
  return null;
}

// Mode 2: all the way from the seed.
function check_whole(ref_realm, world, seed) {
  land_realm7(seed, world);
  if (ref_realm.rounds !== world.rounds) return fail('rounds', world.rounds);
  return check_doubles(ref_realm, world) || check_realm(ref_realm, world, REALM_KEYS) || check_regions(ref_realm, world);
}

// Mode 1, the trails: the reference's regions as the coast left them laid in, the features, the probes and the piece pass the port's.
function check_laid(ref_realm, at, world, seed) {
  land_realm(seed, at.tries, world.realm);
  for (const k of ['land', 'wkind', 'ford', 'level']) world.realm[k].set(at[k]);
  world.realm.e0.set(at.e0);
  world.realm.coast_on = 1;
  for (let slot = 0; slot < SLOT_COUNT; slot++) lay_region(world.regions[slot], at.regions[slot]);
  land_realm7_trails(seed, world);
  const difference = check_arrays(at.J, world.X.fi,
    ['level', 'ford', 'land', 'stair', 'walk', 'comp', 'coast', 'wkind', 'E', 'e0', 'acc', 'down'], 'featureInput');
  return difference || check_realm(ref_realm, world, ['stairs', 'features', 'destinations', 'featureStats', 'roads'])
    || check_regions(ref_realm, world);
}

// The edge model on the final regions: soft ground, banks, the side of every cell, canStepIn, stairPos.
function check_edge(gen, ref_realm) {
  const EW = edge_work_new();
  const port_region = land_region_new();
  const wade = new Uint8Array(320);
  const scree = new Uint8Array(640);
  const bank = new Uint8Array(640);
  const { softGround, bankEdges, sideKind, canStepIn, stairPos } = gen.world;
  for (let slot = 0; slot < SLOT_COUNT; slot++) {
    const region = ref_realm.regions[slot];
    lay_region(port_region, region);
    const soft = softGround(region, ref_realm.seed);
    soft_ground(port_region, ref_realm.seed, port_region.biome, EW, wade, scree);
    if (!same_bytes(soft.wade, wade)) return fail(`softGround ${slot}.wade`);
    if (!same_bytes(soft.scree, scree)) return fail(`softGround ${slot}.scree`);
    const difference = edge_cells(region, port_region, soft, { wade, scree }, { sideKind, canStepIn }, slot);
    if (difference) return difference;
    port_region.gen = 6;
    bank_edges(port_region, ref_realm.seed, EW, bank);
    port_region.gen = 7;
    if (!same_bytes(bankEdges({ ...region, gen: 6 }, ref_realm.seed), bank)) return fail(`bankEdges ${slot}`);
  }
  for (let i = 0; i < 640; i += 7) if (stairPos(ref_realm.seed, i, 28) !== stair_pos(ref_realm.seed, i, 28)
    || stairPos(ref_realm.seed, i, 31) !== stair_pos(ref_realm.seed, i, 31)) return fail('stairPos', i);
  return null;
}

function edge_cells(region, port_region, soft, sg, fns, slot) {
  region.soft = soft;
  port_region.wade = sg.wade;
  port_region.scree = sg.scree;
  for (let cell = 0; cell < 320; cell++) {
    for (let k = 0; k < 4; k++) {
      if (SK_WORDS[side_kind(port_region, cell, k)] !== fns.sideKind(region, cell, SIDE_WORDS[k])) return fail(`sideKind ${slot}`, cell * 4
        + k);
      const x = (cell % 16) + [0, 1, 0, -1][k];
      const y = ((cell / 16) | 0) + [-1, 0, 1, 0][k];
      if (x < 0 || y < 0 || x >= 16 || y >= 20) continue;
      for (const sure of [0, 1]) {
        if (can_step_in(port_region, cell, k, sure, BANK_NONE) !== fns.canStepIn(region, cell, SIDE_WORDS[k], sure ? { sure: true } : {}))
          return fail(`canStepIn ${slot} sure ${sure}`, cell * 4 + k);
      }
    }
  }
  port_region.wade = null;
  port_region.scree = null;
  delete region.soft;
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
    const { R: ref_realm, calls, at } = tap_realm(gen, seed);
    if (!at || calls.length === 0) {
      console.log('no tap fired: LAND_REF must be a private copy with the two tap lines (bash tools/land/ref-make.sh <dir>; now '
        + ref_root() + ')');
      process.exit(2);
    }
    rounds.push(`${seed}:${ref_realm.rounds}`);
    laid.set(seed, check_calls(gen, calls, WA) || check_laid(ref_realm, at, WA, seed) || check_edge(gen, ref_realm));
    whole.set(seed, check_whole(ref_realm, WB, seed));
  }
  const log = console.log;
  const laid_result = await run_module('region (the reference realm laid in)', seeds, (seed) => laid.get(seed));
  const whole_result = await run_module('region', seeds, (seed) => whole.get(seed));
  log('rounds a seed: ' + rounds.join(' '));
  parts_line('region', ['laid', 'whole']);
  process.exit(laid_result || whole_result);
}

main();
