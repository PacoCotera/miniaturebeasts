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
const json = (file) => JSON.parse(readFileSync(new URL(file, RULES), 'utf8'));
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
  const ctx = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  return { C: ctx, win: land_window_new(json('pieces.json').faceRows), ms: {}, refMs: 0, portMs: 0, windows: 0 };
}

const mark_index = (marks, label) => marks.findIndex((mark) => mark.label === label);

// One stage of the port on the reference's window at its `from` mark; null, or the difference.
function check_step(env, marks, step, slot_x, slot_y) {
  const [name, from, to, run] = step;
  const from_index = mark_index(marks, from);
  const to_index = mark_index(marks, to);
  if (from_index < 0 || to_index < 0) return { key: `no mark ${from_index < 0 ? from : to}`, index: -1 };
  land_win_origin(env.win, slot_x, slot_y);
  lay_marks(env.win, env.C, marks, from_index);
  const t0 = performance.now();
  run(env.C, env.win, slot_x, slot_y);
  env.ms[name] = (env.ms[name] || 0) + performance.now() - t0;
  return diff_marks(env.win, env.C, to, marks[to_index].a);
}

// The whole chain on a fresh window, against windowGaps's answer.
function check_chain(env, res, seed, slot_x, slot_y) {
  const t0 = performance.now();
  land_window(env.C, slot_x, slot_y, env.win);
  env.portMs += performance.now() - t0;
  return diff_result(env.win, env.C, res) || (env.win.over ? { key: 'window sizes: ' + env.win.over, index: env.win.over } : null);
}

function check_cell(env, place, seed, slot_x, slot_y, found) {
  const marks = [];
  globalThis.LAND_TAP = (kind, label, payload) => { if (kind === 'mark') marks.push({ label, a: copy_payload(payload) }); };   // a copy made by ref-make.sh has the other checkers' taps too
  const t0 = performance.now();
  const res = place.windowGaps(seed, slot_x, slot_y);
  env.refMs += performance.now() - t0;
  env.windows++;
  const note = (name, difference) => {
    if (difference && !found[name]) found[name] = { key: `cell ${slot_x},${slot_y}: ${difference.key}`, index: difference.index };
  };
  for (const step of STEPS) note(step[0], check_step(env, marks, step, slot_x, slot_y));
  note('chain', check_chain(env, res, seed, slot_x, slot_y));
}

// The worker: the seeds it is given; answers { found: { stage: { seed: diff } }, ms, refMs, portMs, windows }.
async function work(seeds, per) {
  const place = await open_place();
  const env = env_make();
  const found = {};
  for (const seed of seeds) {
    land_ctx(seed, env.C);
    const one = {};
    for (const [slot_x, slot_y] of pick_cells(env.C, seed, per)) check_cell(env, place, seed, slot_x, slot_y, one);
    for (const name of [...STEPS.map((step) => step[0]), 'chain']) (found[name] = found[name] || {})[seed] = one[name] || null;
  }
  return { found, ms: env.ms, refMs: env.refMs, portMs: env.portMs, windows: env.windows };
}

function spawn_worker(seeds, per) {
  return new Promise((resolve, reject) => {
    const args = [new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(','), '--per=' + per];
    const child = spawn(process.execPath, args, { env: process.env });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error('worker failed: ' + code))));
  });
}

function merge(parts) {
  const all = { found: {}, ms: {}, refMs: 0, portMs: 0, windows: 0 };
  for (const part of parts) {
    for (const [name, by] of Object.entries(part.found)) Object.assign((all.found[name] = all.found[name] || {}), by);
    for (const [name, ms] of Object.entries(part.ms)) all.ms[name] = (all.ms[name] || 0) + ms;
    all.refMs += part.refMs;
    all.portMs += part.portMs;
    all.windows += part.windows;
  }
  return all;
}

const arg = (name) => (process.argv.find((argument) => argument.startsWith('--' + name + '=')) || '').split('=')[1];

async function main() {
  const per = Number(arg('per')) || (process.argv.includes('--all') ? PER_ALL : 1);
  if (process.argv.includes('--worker')) {
    process.stdout.write(JSON.stringify(await work(arg('seeds').split(',').map(Number), per)));
    return;
  }
  const everyone = process.argv.includes('--all');
  const seeds = seeds_of(everyone, 'terrain-2');
  const slices = everyone ? Array.from({ length: WORKERS }, (_, worker) => seeds.filter((_s, i) => i % WORKERS === worker)) : [seeds];
  const all = merge(await Promise.all(slices.map((slice) => (everyone ? spawn_worker(slice, per) : work(slice, per)))));
  let code = 0;
  for (const name of [...STEPS.map((step) => step[0]), 'chain']) {
    code |= await run_module('terrain-2 ' + name, seeds, (seed) => all.found[name][seed]);
  }
  parts_line('terrain-2', Object.keys(all.found));
  const whole = (seed) => Object.values(all.found).map((by) => by[seed]).find((difference) => difference) || null;
  code |= await run_module('terrain-2', seeds, whole);
  const ms = Object.entries(all.ms).map(([name, time]) => `${name} ${time.toFixed(0)}`).join(', ');
  const each = (total) => (total / all.windows).toFixed(0);
  console.log(`${all.windows} windows; a window in the reference ${each(all.refMs)} ms (taps on), in the port ${each(all.portMs)} ms`);
  console.log('port stage ms in all: ' + ms);
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
