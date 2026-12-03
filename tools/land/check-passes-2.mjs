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
const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));
const W = WIN_X * CW;
const H = WIN_Y * CH;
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
function cell_classes(C) {
  const lists = [[], [], [], []];
  for (let c = 0; c < NR; c++) {
    const cx = c % RW;
    const cy = (c / RW) | 0;
    const edge = Math.min(cx, cy, RW - 1 - cx, RH - 1 - cy);
    if (C.landC[c] === L_POND && C.tr_by_start[c + 1] > C.tr_by_start[c]) lists[0].push(c);
    if (C.landC[c] === L_WOOD) lists[1].push(c);
    if (C.fordC[c] === 1) lists[2].push(c);
    if (edge >= 2 && edge <= 4) lists[3].push(c);
  }
  return lists;
}

// PER_CLASS cells of each class, seeded; where a class has none, any other cell stands in.
function pick_cells(C, seed) {
  const pick = sampler(seed * 13 + 5);
  const lists = cell_classes(C);
  const cells = [];
  for (const list of lists) {
    for (let i = 0; i < PER_CLASS; i++) cells.push(list.length > 0 ? list[pick(list.length)] : pick(NR));
  }
  return cells.map((c) => [c % RW, (c / RW) | 0]);
}

// ---- the taps ----

function wayups_record(list) {
  const n = list.length;
  const rec = { n, x: new Int32Array(n), y: new Int32Array(n), w: new Int32Array(n), h: new Int32Array(n) };
  list.forEach((a, i) => {
    rec.x[i] = a.x;
    rec.y[i] = a.y;
    rec.w[i] = a.w;
    rec.h[i] = a.h;
  });
  return rec;
}

function note(E, name, d) {
  E.calls[name]++;
  if (d && E.diff[name] === null) E.diff[name] = d;
}

// Runs the port's call, adding its time to the pass's total.
function timed(E, name, fn) {
  const t0 = performance.now();
  const r = fn();
  E.ms[name] += performance.now() - t0;
  return r;
}

function changed(a, b) {
  return diff_typed(a, b) !== null;
}

// openGates: the port on the window before; terrain and gate after.
function tap_gates(E, g, tAfter, gate) {
  const t = g.t.slice();
  land_gates_window(E.K, t, g.gx0, g.gy0, g.ford);
  const got = timed(E, 'openGates', () => land_open_gates(E.C, E.K, g.X, g.Y));
  note(E, 'openGates', diff_typed(t, tAfter, 'openGates.t') || diff_typed(got, gate, 'openGates.gate'));
  if (changed(g.t, tAfter)) E.changed.openGates++;
}

// pondCauseways alone, on the window the gates loop left.
function tap_pond(E, g, p, tAfter) {
  const K = E.K;
  land_gates_window(K, p.t.slice(), g.gx0, g.gy0, g.ford);
  K.gate.fill(0);
  timed(E, 'pondCauseways', () => land_pond_causeways(E.C, K, g.X, g.Y));
  note(E, 'pondCauseways', diff_typed(K.t, tAfter, 'pondCauseways.t'));
  if (changed(p.t, tAfter)) E.changed.pondCauseways++;
}

// cutThicketGaps: the port on the window, gate and gap list before (c); all three and the count after (after).
function tap_gaps(E, c, after) {
  const K = E.K;
  const t = c.t.slice();
  land_gates_window(K, t, c.gx0, c.gy0, null);
  K.gate.set(c.gate);
  K.gaps.set(c.mark);
  const got = timed(E, 'cutThicketGaps', () => land_cut_gaps(E.C, K, c.wayups));
  const d = diff_typed(t, after.t, 'cutThicketGaps.t') || diff_typed(K.gate, after.gate, 'cutThicketGaps.gate')
    || diff_typed(K.gaps, after.mark, 'cutThicketGaps.gaps') || (got === after.cuts ? null : fail('cutThicketGaps.cuts', got));
  note(E, 'cutThicketGaps', d);
  if (after.cuts > 0 || changed(c.t, after.t)) E.changed.cutThicketGaps++;
  if (c.t.includes(TV_CLIFF)) E.cliff++;
  E.cuts += after.cuts;
}

// The tap function: the head taps keep the window before, the return taps run the port.
function tap_make(E) {
  const cur = {};
  return (name, ...a) => {
    if (name === 'openGates') {
      cur.g = { t: a[1].slice(), W: a[2], H: a[3], gx0: a[4], gy0: a[5], X: a[6], Y: a[7], ford: a[8] ? a[8].slice() : null };
      if (a[2] !== W || a[3] !== H) throw new Error('the window is not ' + W + ' x ' + H);
    } else if (name === 'pondCauseways') cur.p = { t: a[1].slice() };
    else if (name === 'pondCauseways:ret') tap_pond(E, cur.g, cur.p, a[0]);
    else if (name === 'openGates:ret') tap_gates(E, cur.g, a[0], a[1]);
    else if (name === 'cutThicketGaps') {
      cur.c = { t: a[0].slice(), gx0: a[3], gy0: a[4], wayups: wayups_record(a[5]), gate: a[6].slice(), mark: a[8].slice() };
    } else if (name === 'cutThicketGaps:ret') tap_gaps(E, cur.c, { t: a[0], gate: a[1], mark: a[2], cuts: a[3] });
  };
}

// ---- the run ----

function env_make() {
  const C = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  const w = land_work_make(W, H);
  const E = { C, K: land_gates_new(w, FACE_ROWS), calls: {}, changed: {}, ms: {}, cliff: 0, cuts: 0, diff: {} };
  for (const n of NAMES) {
    E.calls[n] = 0;
    E.changed[n] = 0;
    E.ms[n] = 0;
  }
  return E;
}

function seed_run(place, E, seed) {
  land_ctx(seed, E.C);
  for (const n of NAMES) E.diff[n] = null;
  for (const [X, Y] of pick_cells(E.C, seed)) place.windowGaps(seed, X, Y);
  const over = E.K.nwu_over + E.K.heap_over;
  if (over > 0) E.diff.cutThicketGaps = E.diff.cutThicketGaps || fail('cutThicketGaps.capacity', over);
  return { ...E.diff };
}

async function main() {
  const place = await open_place();
  const seeds = seeds_of(process.argv.includes('--all'), 'passes-2');
  const E = env_make();
  globalThis.LAND_TAP = tap_make(E);
  const results = new Map();
  for (const seed of seeds) results.set(seed, seed_run(place, E, seed));
  let code = 0;
  for (const n of NAMES) code |= await run_module('passes-2 ' + n, seeds, (seed) => results.get(seed)[n]);
  parts_line('passes-2', NAMES);
  for (const n of NAMES) if (E.calls[n] === 0) { console.log(`passes-2 ${n}: no tap call seen (the copy of the reference lacks its tap lines)`); code = 1; }
  code |= await run_module('passes-2', seeds, (seed) => NAMES.map((n) => results.get(seed)[n]).find((d) => d) || null);
  const calls = NAMES.map((n) => `${n} ${E.calls[n]} (${E.changed[n]} changed the window)`).join(', ');
  console.log(`calls: ${calls}; windows with cliff ${E.cliff}, gaps cut ${E.cuts}`);
  const ms = NAMES.map((n) => `${n} ${E.ms[n].toFixed(0)} ms`).join(', ');
  console.log(`port time on this machine: ${ms} (the pond causeways also run inside openGates)`);
  console.log(`way-ups over the record ${E.K.nwu_over}, heap refusals ${E.K.heap_over}; reference ${ref_root()}`);
  process.exit(code);
}

main();
