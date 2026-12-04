// The land checker of the three window passes that read the seed's context: gates, pond causeways, thicket gaps (docs/land-maker-port.md,
// rule 7; job rewrite-land-passes-2-3): src/land/gates*.mjs, causeways.mjs, gaps*.mjs against the reference's openGates, pondCauseways and
// cutThicketGaps (gen7/place.mjs lines 378-594).
//   LAND_REF=<private copy> node tools/land/check-passes-2.mjs [--all]
// The reference builds 8 cells of each seed (two where a pond lies on a trail, two in wood, two on a ford, two near the coast; the port's
// own context, proved equal by check-terrain-1, names them) with windowGaps(seed, X, Y). The private copy at LAND_REF
// (parity/ref-unpack.sh) has one export line at the end of gen7/place.mjs ({ openGates, pondCauseways, cutThicketGaps }) and tap lines at
// the head of each of the three functions and before each return (pondCauseways ends without a return: its tap is its last line):
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('openGates', S, t, W, H, gx0, gy0, X, Y, fordMask);
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('openGates:ret', t, gate);
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('pondCauseways', S, t, W, H, gx0, gy0, X, Y);
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('pondCauseways:ret', t);
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('cutThicketGaps', t, W, H, gx0, gy0, wayups, gate, S, mark);
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('cutThicketGaps:ret', t, gate, mark, cuts);
// Every call the reference makes is kept with its window before (cloned at the head) and handed here at the return with what it made; the
// port runs on a copy of the window before, with the port's context for the same seed, and the windows (terrain, gate, gap list) and
// what it returns are compared byte for byte. The pond causeways are also run alone, on the window the gates left them.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_ctx_new, land_ctx } from '../../src/land/ctx.mjs';
import { land_work_make } from '../../src/land/passes-work.mjs';
import { land_gates_new, land_gates_window, land_open_gates } from '../../src/land/gates.mjs';
import { land_pond_causeways } from '../../src/land/causeways.mjs';
import { land_cut_gaps } from '../../src/land/gaps.mjs';
import { RW, RH, NR } from '../../src/land/realm-k.mjs';
import { L_POND, L_WOOD } from '../../src/land/realm-level-k.mjs';
import { WIN_X, WIN_Y } from '../../src/land/gates-k.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';
import { TV_CLIFF } from '../../src/land/terrain-k.mjs';
import { sampler, diff_typed, fail } from './check-terrain-1-util.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (file) => JSON.parse(readFileSync(new URL(file, RULES), 'utf8'));
const WIDTH = WIN_X * CW;
const HEIGHT = WIN_Y * CH;
const FACE_ROWS = json('pieces.json').faceRows;
const PER_CLASS = 2;
const NAMES = ['openGates', 'pondCauseways', 'cutThicketGaps'];

async function open_place() {
  const url = pathToFileURL(ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs').href;
  const place = await import(url);
  if (typeof place.openGates !== 'function') throw new Error('LAND_REF has no export line in gen7/place.mjs (' + ref_root() + ')');
  return place;
}

// ---- the cells ----

// Cells by what the realm's land says: a pond with a trail through it, wood, a ford, within 2 to 4 cells of the realm's border.
function cell_classes(ctx) {
  const lists = [[], [], [], []];
  for (let cell = 0; cell < NR; cell++) {
    const cx = cell % RW;
    const cy = (cell / RW) | 0;
    const edge = Math.min(cx, cy, RW - 1 - cx, RH - 1 - cy);
    if (ctx.landC[cell] === L_POND && ctx.tr_by_start[cell + 1] > ctx.tr_by_start[cell]) lists[0].push(cell);
    if (ctx.landC[cell] === L_WOOD) lists[1].push(cell);
    if (ctx.fordC[cell] === 1) lists[2].push(cell);
    if (edge >= 2 && edge <= 4) lists[3].push(cell);
  }
  return lists;
}

// PER_CLASS cells of each class, seeded; where a class has none, any other cell stands in.
function pick_cells(ctx, seed) {
  const pick = sampler(seed * 13 + 5);
  const lists = cell_classes(ctx);
  const cells = [];
  for (const list of lists) {
    for (let i = 0; i < PER_CLASS; i++) cells.push(list.length > 0 ? list[pick(list.length)] : pick(NR));
  }
  return cells.map((cell) => [cell % RW, (cell / RW) | 0]);
}

// ---- the taps ----

function wayups_record(list) {
  const count = list.length;
  const rec = { n: count, x: new Int32Array(count), y: new Int32Array(count), w: new Int32Array(count), h: new Int32Array(count) };
  list.forEach((wayup, i) => {
    rec.x[i] = wayup.x;
    rec.y[i] = wayup.y;
    rec.w[i] = wayup.w;
    rec.h[i] = wayup.h;
  });
  return rec;
}

function note(env, name, difference) {
  env.calls[name]++;
  if (difference && env.diff[name] === null) env.diff[name] = difference;
}

// Runs the port's call, adding its time to the pass's total.
function timed(env, name, fn) {
  const t0 = performance.now();
  const result = fn();
  env.ms[name] += performance.now() - t0;
  return result;
}

function changed(before, after) {
  return diff_typed(before, after) !== null;
}

// openGates: the port on the window before; terrain and gate after.
function tap_gates(env, grid, tAfter, gate) {
  const tiles = grid.t.slice();
  land_gates_window(env.K, tiles, grid.gx0, grid.gy0, grid.ford);
  const got = timed(env, 'openGates', () => land_open_gates(env.C, env.K, grid.X, grid.Y));
  note(env, 'openGates', diff_typed(tiles, tAfter, 'openGates.t') || diff_typed(got, gate, 'openGates.gate'));
  if (changed(grid.t, tAfter)) env.changed.openGates++;
}

// pondCauseways alone, on the window the gates loop left.
function tap_pond(env, grid, pond, tAfter) {
  const gates = env.K;
  land_gates_window(gates, pond.t.slice(), grid.gx0, grid.gy0, grid.ford);
  gates.gate.fill(0);
  timed(env, 'pondCauseways', () => land_pond_causeways(env.C, gates, grid.X, grid.Y));
  note(env, 'pondCauseways', diff_typed(gates.t, tAfter, 'pondCauseways.t'));
  if (changed(pond.t, tAfter)) env.changed.pondCauseways++;
}

// cutThicketGaps: the port on the window, gate and gap list before (c); all three and the count after (after).
function tap_gaps(env, call, after) {
  const gates = env.K;
  const tiles = call.t.slice();
  land_gates_window(gates, tiles, call.gx0, call.gy0, null);
  gates.gate.set(call.gate);
  gates.gaps.set(call.mark);
  const got = timed(env, 'cutThicketGaps', () => land_cut_gaps(env.C, gates, call.wayups));
  const difference = diff_typed(tiles, after.t, 'cutThicketGaps.t') || diff_typed(gates.gate, after.gate, 'cutThicketGaps.gate')
    || diff_typed(gates.gaps, after.mark, 'cutThicketGaps.gaps') || (got === after.cuts ? null : fail('cutThicketGaps.cuts', got));
  note(env, 'cutThicketGaps', difference);
  if (after.cuts > 0 || changed(call.t, after.t)) env.changed.cutThicketGaps++;
  if (call.t.includes(TV_CLIFF)) env.cliff++;
  env.cuts += after.cuts;
}

// The tap function: the head taps keep the window before, the return taps run the port.
function tap_make(env) {
  const cur = {};
  return (name, ...args) => {
    if (name === 'openGates') {
      cur.g = { t: args[1].slice(), W: args[2], H: args[3], gx0: args[4], gy0: args[5], X: args[6], Y: args[7], ford: args[8]
        ? args[8].slice() : null };
      if (args[2] !== WIDTH || args[3] !== HEIGHT) throw new Error('the window is not ' + WIDTH + ' x ' + HEIGHT);
    } else if (name === 'pondCauseways') cur.p = { t: args[1].slice() };
    else if (name === 'pondCauseways:ret') tap_pond(env, cur.g, cur.p, args[0]);
    else if (name === 'openGates:ret') tap_gates(env, cur.g, args[0], args[1]);
    else if (name === 'cutThicketGaps') {
      cur.c = { t: args[0].slice(), gx0: args[3], gy0: args[4], wayups: wayups_record(args[5]), gate: args[6].slice(), mark
        : args[8].slice() };
    } else if (name === 'cutThicketGaps:ret') tap_gaps(env, cur.c, { t: args[0], gate: args[1], mark: args[2], cuts: args[3] });
  };
}

// ---- the run ----

function env_make() {
  const ctx = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  const work = land_work_make(WIDTH, HEIGHT);
  const env = { C: ctx, K: land_gates_new(work, FACE_ROWS), calls: {}, changed: {}, ms: {}, cliff: 0, cuts: 0, diff: {} };
  for (const name of NAMES) {
    env.calls[name] = 0;
    env.changed[name] = 0;
    env.ms[name] = 0;
  }
  return env;
}

function seed_run(place, env, seed) {
  land_ctx(seed, env.C);
  for (const name of NAMES) env.diff[name] = null;
  for (const [slot_x, slot_y] of pick_cells(env.C, seed)) place.windowGaps(seed, slot_x, slot_y);
  const over = env.K.nwu_over + env.K.heap_over;
  if (over > 0) env.diff.cutThicketGaps = env.diff.cutThicketGaps || fail('cutThicketGaps.capacity', over);
  return { ...env.diff };
}

async function main() {
  const place = await open_place();
  const seeds = seeds_of(process.argv.includes('--all'), 'passes-2');
  const env = env_make();
  globalThis.LAND_TAP = tap_make(env);
  const results = new Map();
  for (const seed of seeds) results.set(seed, seed_run(place, env, seed));
  let code = 0;
  for (const name of NAMES) code |= await run_module('passes-2 ' + name, seeds, (seed) => results.get(seed)[name]);
  parts_line('passes-2', NAMES);
  for (const name of NAMES)
    if (env.calls[name] === 0) {
      console.log(`passes-2 ${name}: no tap call seen (the copy of the reference lacks its tap lines)`);
      code = 1;
    }
  code |= await run_module('passes-2', seeds, (seed) => NAMES.map((name) => results.get(seed)[name]).find((difference) => difference)
    || null);
  const calls = NAMES.map((name) => `${name} ${env.calls[name]} (${env.changed[name]} changed the window)`).join(', ');
  console.log(`calls: ${calls}; windows with cliff ${env.cliff}, gaps cut ${env.cuts}`);
  const ms = NAMES.map((name) => `${name} ${env.ms[name].toFixed(0)} ms`).join(', ');
  console.log(`port time on this machine: ${ms} (the pond causeways also run inside openGates)`);
  console.log(`way-ups over the record ${env.K.nwu_over}, heap refusals ${env.K.heap_over}; reference ${ref_root()}`);
  process.exit(code);
}

main();
