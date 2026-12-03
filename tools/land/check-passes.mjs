// The checker of src/land/terrain-k.mjs and src/land/passes.mjs against the reference (docs/land-maker-port.md, rule 7; job 5).
//   LAND_REF=<private copy> node tools/land/check-passes.mjs [--all]
// The reference's six passes (gen7/place.mjs: majority, minFeature, breakBanks, dropPools, smoothBays, fillPockets) are run by the reference's own cell (windowGaps) for 6 cells of each seed.
// The private copy of the reference (LAND_REF, made by parity/ref-unpack.sh into /tmp) has two changes, said in the report: an `export` on each of the six passes, and one tap line at the head of each,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', <the arguments>);
// Every call the reference makes is handed here before it runs; here the reference's pass runs on one copy of the window and the port's on another (the masks made by asking the reference's callbacks
// on every tile), and the two windows are compared byte for byte, with the count the pass returns. Then lone-plain, block-ok, pair-ok and wander against the reference's on windows the cells made.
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
const CELLS = [[3, 50], [76, 50], [40, 2], [45, 55], [36, 45]];   // two coast cells (west, east), the north coast, two inland cells with streams; the home cell is the sixth
const KEEP_WINDOWS = 10;
const NAMES = ['majority', 'minFeature', 'breakBanks', 'dropPools', 'smoothBays', 'fillPockets'];

const json = (name) => JSON.parse(readFileSync(RULES + name, 'utf8'));

function table_of(fn) {
  const t = new Uint8Array(TV_COUNT);
  for (let v = 0; v < TV_COUNT; v++) t[v] = fn(v) ? 1 : 0;
  return t;
}

function mask_of(n, fn) {
  const m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = fn(i) ? 1 : 0;
  return m;
}

function any(m) {
  return m !== null && m !== undefined && m.some((v) => v !== 0);
}

function first_diff(a, b) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i;
  return -1;
}

// The state of one run: the reference's place module, the work records by window size, the counts, the first difference, the windows kept for the small checks.
function state_make(place) {
  const counts = {};
  for (const n of NAMES) counts[n] = { calls: 0, equal: 0 };
  return { place, work: null, busy: false, counts, used: { skip: 0, lane: 0, hold: 0, sea: 0, island: 0, gate: 0 }, diff: null, cell: '', kept: [] };
}

function note(S, name, a, b, ra, rb) {
  const c = S.counts[name];
  c.calls++;
  const i = first_diff(a, b);
  if (i < 0 && ra === rb) { c.equal++; return; }
  if (S.diff === null) S.diff = { key: name + ' ' + S.cell + (i < 0 ? ' (count ' + ra + ' / ' + rb + ')' : ''), index: i };
}

function pass_majority(S, [a, W, H, passes]) {
  const A = a.slice();
  const B = a.slice();
  S.place.majority(A, W, H, passes);
  land_majority(B, W, H, passes, S.work);
  note(S, 'majority', A, B, 0, 0);
}

function pass_min_feature(S, [a, W, H, skip, never, passes, toGrass, lane, hold]) {
  const A = a.slice();
  const B = a.slice();
  const sk = table_of(skip);
  const nv = table_of(never);
  const ln = lane ? lane : null;
  const hd = hold ? hold : null;
  if (sk.some((v) => v)) S.used.skip++;
  if (any(ln)) S.used.lane++;
  if (any(hd)) S.used.hold++;
  S.place.minFeature(A, W, H, skip, never, passes, toGrass, lane, hold);
  land_min_feature(B, W, H, sk, nv, passes, toGrass, ln, hd, S.work);
  note(S, 'minFeature', A, B, 0, 0);
}

function pass_break_banks(S, [t, W, H, sea]) {
  const A = t.slice();
  const B = t.slice();
  const mask = mask_of(W * H, sea);
  if (any(mask)) S.used.sea++;
  S.place.breakBanks(A, W, H, sea);
  land_break_banks(B, W, H, mask);
  note(S, 'breakBanks', A, B, 0, 0);
}

function pass_drop_pools(S, [t, W, H]) {
  const A = t.slice();
  const B = t.slice();
  S.place.dropPools(A, W, H);
  land_drop_pools(B, W, H, S.work);
  note(S, 'dropPools', A, B, 0, 0);
}

function pass_smooth_bays(S, [t, W, H, v]) {
  const A = t.slice();
  const B = t.slice();
  S.place.smoothBays(A, W, H, v);
  land_smooth_bays(B, W, H, v, S.work);
  note(S, 'smoothBays', A, B, 0, 0);
}

function pass_fill_pockets(S, [t, W, H, gx0, gy0, island, gate]) {
  const A = t.slice();
  const B = t.slice();
  const cw = S.place.CW;
  const ch = S.place.CH;
  const isl = mask_of(W * H, (i) => island.has(Math.floor((gx0 + (i % W)) / cw) * 1000 + Math.floor((gy0 + Math.floor(i / W)) / ch)));
  const gt = gate ? gate : null;
  if (any(isl)) S.used.island++;
  if (any(gt)) S.used.gate++;
  const ra = S.place.fillPockets(A, W, H, gx0, gy0, island, gate);
  const rb = land_fill_pockets(B, W, H, isl, gt, S.work);
  note(S, 'fillPockets', A, B, ra, rb);
  if (S.kept.length < KEEP_WINDOWS && A.length === W * H) S.kept.push({ t: A, W, H });
}

const HANDLERS = {
  majority: pass_majority, minFeature: pass_min_feature, breakBanks: pass_break_banks, dropPools: pass_drop_pools, smoothBays: pass_smooth_bays, fillPockets: pass_fill_pockets,
};

// The reference's tap: one call of a pass, before it runs. The passes the checker itself runs on copies are not tapped again; a copy made by ref-make.sh carries the other checkers' taps too, which are not this checker's.
function tap(S, name, args) {
  if (S.busy || !Object.hasOwn(HANDLERS, name)) return;
  S.busy = true;
  try {
    const W = args[1];
    const H = args[2];
    if (S.work === null || S.work.w !== W || S.work.h !== H) S.work = land_work_make(W, H);
    HANDLERS[name](S, args);
  } finally {
    S.busy = false;
  }
}

// The six cells of a seed: the cells of CELLS and the home cell of the first region.
function cells_of(R, seed) {
  const G = R.w7.genWorld7(seed, HOME_SLOT);
  const c = G.spawns[0];
  return CELLS.concat([[HOME_SLOT[0] * MW + (c % MW), HOME_SLOT[1] * MH + Math.floor(c / MW)]]);
}

// Windows the cells made, held for the small functions: every tile and every 2 x 2 block against the reference's lonePlainAt and blockOk.
function check_tiles(S) {
  const buf = new Uint8Array(4);
  let tiles = 0;
  let blocks = 0;
  for (const { t, W, H } of S.kept) {
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const k = y * W + x;
        tiles++;
        if (S.place.lonePlainAt(t, W, k) !== land_lone_plain(t, W, k)) return { key: 'lone-plain at ' + k, index: k };
      }
    }
    for (let y = 0; y + 1 < H; y++) {
      for (let x = 0; x + 1 < W; x++) {
        const k = y * W + x;
        buf[0] = t[k]; buf[1] = t[k + 1]; buf[2] = t[k + W]; buf[3] = t[k + W + 1];
        blocks++;
        if (S.place.blockOk([buf[0], buf[1], buf[2], buf[3]]) !== land_block_ok(buf, 4)) return { key: 'block-ok at ' + k, index: k };
      }
    }
  }
  S.small = { tiles, blocks };
  return null;
}

function check_pairs(S) {
  for (let a = 0; a < TV_COUNT; a++) {
    for (let b = 0; b < TV_COUNT; b++) if (S.place.pairOk(a, b) !== land_pair_ok(a, b)) return { key: 'pair-ok ' + a + ' ' + b, index: -1 };
  }
  return null;
}

function check_wander(S) {
  for (let seed = 1; seed <= 3; seed++) {
    for (let axis = 1; axis <= 2; axis++) {
      for (let n = -300; n < 6000; n++) {
        if (S.place.wanderOf(seed, axis, n) !== land_wander(seed, axis, n)) return { key: 'wander ' + seed + ' ' + axis + ' ' + n, index: n };
      }
    }
  }
  return null;
}

// The six cells of one seed: the reference makes each window (its passes are tapped), then the cell's result is the first difference seen.
function run_seed(S, R, seed) {
  S.diff = null;
  S.kept = [];
  const cells = cells_of(R, seed);
  for (const [X, Y] of cells) {
    S.cell = 'seed ' + seed + ' cell ' + X + ',' + Y;
    S.place.windowGaps(seed, X, Y);
  }
  return S.diff !== null ? S.diff : check_tiles(S);
}

function print_counts(S) {
  for (const n of NAMES) console.log(`${n}: ${S.counts[n].equal} of ${S.counts[n].calls} calls equal`);
  const u = S.used;
  console.log(`callbacks not empty: skip ${u.skip}, lane ${u.lane}, hold ${u.hold}, sea ${u.sea}, island ${u.island}, gate ${u.gate} (calls)`);
  if (S.small) console.log(`lone-plain, block-ok on the last seed's kept windows: ${S.small.tiles} tiles, ${S.small.blocks} blocks equal`);
}

async function main() {
  const all = process.argv.includes('--all');
  const R = await openReference();
  const place = await import(pathToFileURL(ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs').href);
  land_pairs_build(json('set.json'), json('terrain.json'));
  const S = state_make(place);
  globalThis.LAND_TAP = (name, ...args) => tap(S, name, args);
  const results = {};
  for (const seed of seeds_of(all, 'passes')) results[seed] = run_seed(S, R, seed);
  globalThis.LAND_TAP = undefined;
  const small = check_pairs(S) || check_wander(S);
  print_counts(S);
  parts_line('passes', [...NAMES, 'tiles', 'pairs', 'wander']);
  let code = 0;
  for (const n of NAMES) if (S.counts[n].calls === 0) { console.log(`passes ${n}: no tap call seen (the copy of the reference lacks its tap lines)`); code = 1; }
  code |= await run_module('passes', seeds_of(all, 'passes'), (seed) => results[seed] || small);
  process.exit(code);
}

main();
