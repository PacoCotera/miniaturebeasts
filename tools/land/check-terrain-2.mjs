// The land checker of a cell's settled window (docs/land-maker-port.md, rule 7; job rewrite-land-terrain-2-3): src/land/window*.mjs
// against the reference's windowOf
// (gen7/place.mjs lines 595-1058, read through its exported `windowGaps(seed, X, Y)`), stage by stage.
//   LAND_REF=<private copy> node tools/land/check-terrain-2.mjs [--all] [--per=N]
// The private copy at LAND_REF (parity/ref-unpack.sh) has the tap lines of check-terrain-2-taps.mjs (run it once: `LAND_REF=... node
// tools/land/check-terrain-2-taps.mjs`): a tap
// beside every stg(label) call of windowOf and three marks of its own, each handing over a copy of the window's terrain and of the
// stage's own outputs. For each seed and cell
// (ten classes of cell, check-terrain-2-cells.mjs; 1 cell a class by default, 4 with --all) the reference's windowGaps runs with the taps
// on and keeps what each mark handed
// over; then each stage of the port (check-terrain-2-steps.mjs) runs on the window of the reference's mark before it, so every stage is
// checked alone, and what it made is
// compared byte by byte with the next mark; at the end the whole chain (land_window) runs and t, gaps, wayups, falls and banks are
// compared with windowGaps's answer.
// --all: the 48 seeds, in four processes side by side (a window costs about a second in the reference); a run of one seed set at a time.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_ctx_new, land_ctx } from '../../src/land/ctx.mjs';
import { land_pairs_build } from '../../src/land/terrain-k.mjs';
import { land_window_new, land_win_origin } from '../../src/land/window.mjs';
import { land_window } from '../../src/land/window-make.mjs';
import { pick_cells } from './check-terrain-2-cells.mjs';
import { copy_payload, lay_marks, diff_marks, diff_result } from './check-terrain-2-lay.mjs';
import { STEPS } from './check-terrain-2-steps.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, RULES), 'utf8'));
const WORKERS = 4;
const PER_ALL = 4;

async function open_place() {
  const url = pathToFileURL(ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/gen7/place.mjs').href;
  const place = await import(url);
  if (typeof place.windowGaps !== 'function') throw new Error('LAND_REF has no windowGaps (' + ref_root() + ')');
  return place;
}

function env_make() {
  land_pairs_build(json('set.json'), json('terrain.json'));
  const C = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  return { C, win: land_window_new(json('pieces.json').faceRows), ms: {}, refMs: 0, portMs: 0, windows: 0 };
}

const mark_index = (marks, label) => marks.findIndex((m) => m.label === label);

// One stage of the port on the reference's window at its `from` mark; null, or the difference.
function check_step(E, marks, step, X, Y) {
  const [name, from, to, run] = step;
  const f = mark_index(marks, from);
  const t = mark_index(marks, to);
  if (f < 0 || t < 0) return { key: `no mark ${f < 0 ? from : to}`, index: -1 };
  land_win_origin(E.win, X, Y);
  lay_marks(E.win, E.C, marks, f);
  const t0 = performance.now();
  run(E.C, E.win, X, Y);
  E.ms[name] = (E.ms[name] || 0) + performance.now() - t0;
  return diff_marks(E.win, E.C, to, marks[t].a);
}

// The whole chain on a fresh window, against windowGaps's answer.
function check_chain(E, res, seed, X, Y) {
  const t0 = performance.now();
  land_window(E.C, X, Y, E.win);
  E.portMs += performance.now() - t0;
  return diff_result(E.win, E.C, res) || (E.win.over ? { key: 'window sizes: ' + E.win.over, index: E.win.over } : null);
}

function check_cell(E, place, seed, X, Y, found) {
  const marks = [];
  globalThis.LAND_TAP = (kind, label, payload) => { if (kind === 'mark') marks.push({ label, a: copy_payload(payload) }); };   // a copy made by ref-make.sh has the other checkers' taps too
  const t0 = performance.now();
  const res = place.windowGaps(seed, X, Y);
  E.refMs += performance.now() - t0;
  E.windows++;
  const note = (name, d) => {
    if (d && !found[name]) found[name] = { key: `cell ${X},${Y}: ${d.key}`, index: d.index };
  };
  for (const step of STEPS) note(step[0], check_step(E, marks, step, X, Y));
  note('chain', check_chain(E, res, seed, X, Y));
}

// The worker: the seeds it is given; answers { found: { stage: { seed: diff } }, ms, refMs, portMs, windows }.
async function work(seeds, per) {
  const place = await open_place();
  const E = env_make();
  const found = {};
  for (const seed of seeds) {
    land_ctx(seed, E.C);
    const one = {};
    for (const [X, Y] of pick_cells(E.C, seed, per)) check_cell(E, place, seed, X, Y, one);
    for (const name of [...STEPS.map((s) => s[0]), 'chain']) (found[name] = found[name] || {})[seed] = one[name] || null;
  }
  return { found, ms: E.ms, refMs: E.refMs, portMs: E.portMs, windows: E.windows };
}

function spawn_worker(seeds, per) {
  return new Promise((resolve, reject) => {
    const args = [new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(','), '--per=' + per];
    const child = spawn(process.execPath, args, { env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => process.stderr.write(d));
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error('worker failed: ' + code))));
  });
}

function merge(parts) {
  const all = { found: {}, ms: {}, refMs: 0, portMs: 0, windows: 0 };
  for (const p of parts) {
    for (const [name, by] of Object.entries(p.found)) Object.assign((all.found[name] = all.found[name] || {}), by);
    for (const [name, ms] of Object.entries(p.ms)) all.ms[name] = (all.ms[name] || 0) + ms;
    all.refMs += p.refMs;
    all.portMs += p.portMs;
    all.windows += p.windows;
  }
  return all;
}

const arg = (name) => (process.argv.find((a) => a.startsWith('--' + name + '=')) || '').split('=')[1];

async function main() {
  const per = Number(arg('per')) || (process.argv.includes('--all') ? PER_ALL : 1);
  if (process.argv.includes('--worker')) {
    process.stdout.write(JSON.stringify(await work(arg('seeds').split(',').map(Number), per)));
    return;
  }
  const everyone = process.argv.includes('--all');
  const seeds = seeds_of(everyone, 'terrain-2');
  const slices = everyone ? Array.from({ length: WORKERS }, (_, w) => seeds.filter((_s, i) => i % WORKERS === w)) : [seeds];
  const all = merge(await Promise.all(slices.map((s) => (everyone ? spawn_worker(s, per) : work(s, per)))));
  let code = 0;
  for (const name of [...STEPS.map((s) => s[0]), 'chain']) {
    code |= await run_module('terrain-2 ' + name, seeds, (seed) => all.found[name][seed]);
  }
  parts_line('terrain-2', Object.keys(all.found));
  const whole = (seed) => Object.values(all.found).map((by) => by[seed]).find((d) => d) || null;
  code |= await run_module('terrain-2', seeds, whole);
  const ms = Object.entries(all.ms).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', ');
  const each = (v) => (v / all.windows).toFixed(0);
  console.log(`${all.windows} windows; a window in the reference ${each(all.refMs)} ms (taps on), in the port ${each(all.portMs)} ms`);
  console.log('port stage ms in all: ' + ms);
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
