// The checker of src/land/terrain-k.mjs and src/land/passes.mjs against the reference (docs/land-maker-port.md, rule 7; job 5).
//   LAND_REF=<private copy> node tools/land/check-passes.mjs [--all]
// The reference's six passes (gen7/place.mjs: majority, minFeature, breakBanks, dropPools, smoothBays, fillPockets) are run by the
// reference's own cell (windowGaps) for 6 cells of each seed.
// The private copy of the reference (LAND_REF, made by parity/ref-unpack.sh into /tmp) has two changes, said in the report: an `export` on
// each of the six passes, and one tap line at the head of each,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', <the arguments>);
// Every call the reference makes is handed here before it runs; here the reference's pass runs on one copy of the window and the port's on
// another (the masks made by asking the reference's callbacks
// on every tile), and the two windows are compared byte for byte, with the count the pass returns. Then lone-plain, block-ok, pair-ok and
// wander against the reference's on windows the cells made.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ref_root, openReference, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_pairs_build, land_pair_ok, land_lone_plain, land_block_ok, land_wander, TV_COUNT } from '../../src/land/terrain-k.mjs';
import { land_work_make } from '../../src/land/passes-work.mjs';
import { land_majority, land_min_feature } from '../../src/land/passes.mjs';
import { land_break_banks, land_drop_pools, land_smooth_bays, land_fill_pockets } from '../../src/land/passes-2.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url).pathname;
const HOME_SLOT = [2, 2];
const MW = 16;
const MH = 20;
const CELLS = [[3, 50], [76, 50], [40, 2], [45, 55], [36, 45]];
  // two coast cells (west, east), the north coast, two inland cells with streams; the home cell is the sixth
const KEEP_WINDOWS = 10;
const NAMES = ['majority', 'minFeature', 'breakBanks', 'dropPools', 'smoothBays', 'fillPockets'];

const json = (name) => JSON.parse(readFileSync(RULES + name, 'utf8'));

function table_of(fn) {
  const table = new Uint8Array(TV_COUNT);
  for (let value = 0; value < TV_COUNT; value++) table[value] = fn(value) ? 1 : 0;
  return table;
}

function mask_of(count, fn) {
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) mask[i] = fn(i) ? 1 : 0;
  return mask;
}

function any(mask) {
  return mask !== null && mask !== undefined && mask.some((value) => value !== 0);
}

function first_diff(left, right) {
  for (let i = 0; i < left.length; i++) if (left[i] !== right[i]) return i;
  return -1;
}

// The state of one run: the reference's place module, the work records by window size, the counts, the first
// difference, the windows kept for the small checks.
function state_make(place) {
  const counts = {};
  for (const name of NAMES) counts[name] = { calls: 0, equal: 0 };
  return { place, work: null, busy: false, counts, used: { skip: 0, lane: 0, hold: 0, sea: 0, island: 0, gate: 0 }, diff: null, cell: '',
    kept: [] };
}

function note(state, name, want, got, ra, rb) {
  const counter = state.counts[name];
  counter.calls++;
  const i = first_diff(want, got);
  if (i < 0 && ra === rb) { counter.equal++; return; }
  if (state.diff === null) state.diff = { key: name + ' ' + state.cell + (i < 0 ? ' (count ' + ra + ' / ' + rb + ')' : ''), index: i };
}

function pass_majority(state, [tiles, width, height, passes]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  state.place.majority(by_reference, width, height, passes);
  land_majority(by_port, width, height, passes, state.work);
  note(state, 'majority', by_reference, by_port, 0, 0);
}

function pass_min_feature(state, [tiles, width, height, skip, never, passes, toGrass, lane, hold]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  const sk = table_of(skip);
  const nv = table_of(never);
  const ln = lane ? lane : null;
  const hd = hold ? hold : null;
  if (sk.some((value) => value)) state.used.skip++;
  if (any(ln)) state.used.lane++;
  if (any(hd)) state.used.hold++;
  state.place.minFeature(by_reference, width, height, skip, never, passes, toGrass, lane, hold);
  land_min_feature(by_port, width, height, sk, nv, passes, toGrass, ln, hd, state.work);
  note(state, 'minFeature', by_reference, by_port, 0, 0);
}

function pass_break_banks(state, [tiles, width, height, sea]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  const mask = mask_of(width * height, sea);
  if (any(mask)) state.used.sea++;
  state.place.breakBanks(by_reference, width, height, sea);
  land_break_banks(by_port, width, height, mask);
  note(state, 'breakBanks', by_reference, by_port, 0, 0);
}

function pass_drop_pools(state, [tiles, width, height]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  state.place.dropPools(by_reference, width, height);
  land_drop_pools(by_port, width, height, state.work);
  note(state, 'dropPools', by_reference, by_port, 0, 0);
}

function pass_smooth_bays(state, [tiles, width, height, value]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  state.place.smoothBays(by_reference, width, height, value);
  land_smooth_bays(by_port, width, height, value, state.work);
  note(state, 'smoothBays', by_reference, by_port, 0, 0);
}

function pass_fill_pockets(state, [tiles, width, height, gx0, gy0, island, gate]) {
  const by_reference = tiles.slice();
  const by_port = tiles.slice();
  const cw = state.place.CW;
  const ch = state.place.CH;
  const isl = mask_of(width * height, (i) => island.has(Math.floor((gx0 + (i % width)) / cw) * 1000 + Math.floor((gy0
    + Math.floor(i / width)) / ch)));
  const gt = gate ? gate : null;
  if (any(isl)) state.used.island++;
  if (any(gt)) state.used.gate++;
  const ra = state.place.fillPockets(by_reference, width, height, gx0, gy0, island, gate);
  const rb = land_fill_pockets(by_port, width, height, isl, gt, state.work);
  note(state, 'fillPockets', by_reference, by_port, ra, rb);
  if (state.kept.length < KEEP_WINDOWS && by_reference.length === width * height) state.kept.push({ t: by_reference, W: width, H: height });
}

const HANDLERS = {
  majority: pass_majority, minFeature: pass_min_feature, breakBanks: pass_break_banks, dropPools: pass_drop_pools, smoothBays
    : pass_smooth_bays, fillPockets: pass_fill_pockets,
};

// The reference's tap: one call of a pass, before it runs. The passes the checker itself runs on copies are not tapped again; a copy made
// by ref-make.sh carries the other checkers' taps too, which are not this checker's.
function tap(state, name, args) {
  if (state.busy || !Object.hasOwn(HANDLERS, name)) return;
  state.busy = true;
  try {
    const width = args[1];
    const height = args[2];
    if (state.work === null || state.work.w !== width || state.work.h !== height) state.work = land_work_make(width, height);
    HANDLERS[name](state, args);
  } finally {
    state.busy = false;
  }
}

// The six cells of a seed: the cells of CELLS and the home cell of the first region.
function cells_of(reference, seed) {
  const world = reference.w7.genWorld7(seed, HOME_SLOT);
  const cell = world.spawns[0];
  return CELLS.concat([[HOME_SLOT[0] * MW + (cell % MW), HOME_SLOT[1] * MH + Math.floor(cell / MW)]]);
}

// Windows the cells made, held for the small functions: every tile and every 2 x 2 block against the reference's lonePlainAt and blockOk.
function check_tiles(state) {
  const buf = new Uint8Array(4);
  let tiles = 0;
  let blocks = 0;
  for (const { t: kept_tiles, W: width, H: height } of state.kept) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const k = y * width + x;
        tiles++;
        if (state.place.lonePlainAt(kept_tiles, width, k) !== land_lone_plain(kept_tiles, width, k)) return { key: 'lone-plain at ' + k,
          index: k };
      }
    }
    for (let y = 0; y + 1 < height; y++) {
      for (let x = 0; x + 1 < width; x++) {
        const k = y * width + x;
        buf[0] = kept_tiles[k]; buf[1] = kept_tiles[k + 1]; buf[2] = kept_tiles[k + width]; buf[3] = kept_tiles[k + width + 1];
        blocks++;
        if (state.place.blockOk([buf[0], buf[1], buf[2], buf[3]]) !== land_block_ok(buf, 4)) return { key: 'block-ok at ' + k, index: k };
      }
    }
  }
  state.small = { tiles, blocks };
  return null;
}

function check_pairs(state) {
  for (let first = 0; first < TV_COUNT; first++) {
    for (let second = 0; second < TV_COUNT; second++) if (state.place.pairOk(first, second) !== land_pair_ok(first, second)) return { key
      : 'pair-ok ' + first + ' ' + second, index: -1 };
  }
  return null;
}

function check_wander(state) {
  for (let seed = 1; seed <= 3; seed++) {
    for (let axis = 1; axis <= 2; axis++) {
      for (let probe = -300; probe < 6000; probe++) {
        if (state.place.wanderOf(seed, axis, probe) !== land_wander(seed, axis, probe)) return { key: 'wander ' + seed + ' ' + axis + ' '
          + probe, index: probe };
      }
    }
  }
  return null;
}

// The six cells of one seed: the reference makes each window (its passes are tapped), then the cell's result is the first difference seen.
function run_seed(state, reference, seed) {
  state.diff = null;
  state.kept = [];
  const cells = cells_of(reference, seed);
  for (const [slot_x, slot_y] of cells) {
    state.cell = 'seed ' + seed + ' cell ' + slot_x + ',' + slot_y;
    state.place.windowGaps(seed, slot_x, slot_y);
  }
  return state.diff !== null ? state.diff : check_tiles(state);
}

function print_counts(state) {
  for (const name of NAMES) console.log(`${name}: ${state.counts[name].equal} of ${state.counts[name].calls} calls equal`);
  const used = state.used;
  console.log(`callbacks not empty: skip ${used.skip}, lane ${used.lane}, hold ${used.hold}, sea ${used.sea}, `
    + `island ${used.island}, gate ${used.gate} (calls)`);
  if (state.small) {
    console.log(`lone-plain, block-ok on the last seed's kept windows: ${state.small.tiles} tiles, ${state.small.blocks} blocks equal`);
  }
}

async function main() {
  const all = process.argv.includes('--all');
  const reference = await openReference();
  const place = await import(pathToFileURL(ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs').href);
  land_pairs_build(json('set.json'), json('terrain.json'));
  const state = state_make(place);
  globalThis.LAND_TAP = (name, ...args) => tap(state, name, args);
  const results = {};
  for (const seed of seeds_of(all, 'passes')) results[seed] = run_seed(state, reference, seed);
  globalThis.LAND_TAP = undefined;
  const small = check_pairs(state) || check_wander(state);
  print_counts(state);
  parts_line('passes', [...NAMES, 'tiles', 'pairs', 'wander']);
  let code = 0;
  for (const name of NAMES)
    if (state.counts[name].calls === 0) {
      console.log(`passes ${name}: no tap call seen (the copy of the reference lacks its tap lines)`);
      code = 1;
    }
  code |= await run_module('passes', seeds_of(all, 'passes'), (seed) => results[seed] || small);
  process.exit(code);
}

main();
