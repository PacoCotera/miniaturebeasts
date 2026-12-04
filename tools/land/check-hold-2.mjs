// The land checker of the life of the regions, the starts and what a cell holds (docs/land-maker-port.md, rule 7; job
// rewrite-land-hold-2-3): src/land/life*.mjs and hold*.mjs against the reference's genLife5 (logic/world.mjs), regionKinds
// (logic/regions.mjs), and gen7/hold.mjs (lifeOf, startsOf, hostOf, isStartCell, holdOf).
//   LAND_REF=<private copy> node tools/land/check-hold-2.mjs [--all] [--only=life,starts,hold]
// The private copy at LAND_REF needs two edits to gen7/hold.mjs (node tools/land/check-hold-2-taps.mjs lays them): a tap at the head of
// holdOf and the export of lifeOf, startsOf and hostOf. Nothing else of the reference is changed.
// The parts, one line each (code: check-hold-2-<name>.mjs):
//   life     the kinds of each region, genLife5's creatures and lifeOf's counts for the 25 regions at kind versions 1 and 3
//   starts   isStartCell for every cell, startsOf, hostOf and the strike mark's host test
//   hold     holdOf for every land cell of the home region and 40 cells of other regions, and the soft ground's cells, on the
//            reference's own input and on the port's, at kind versions 3 and 1
// 3 seeds by default; --all: the 48 seeds, four processes side by side, and the line "hold-2: 48 of 48 seeds equal".
import { spawn } from 'node:child_process';
import { ref_root, seeds_of, run_module } from './ref.mjs';
import { env_seed, pick_cells } from './check-hold-1-env.mjs';
import { open_hold_2_ref, env_hold_2 } from './check-hold-2-env.mjs';
import { check_life } from './check-hold-2-life.mjs';
import { check_starts } from './check-hold-2-starts.mjs';
import { check_hold } from './check-hold-2-hold.mjs';

const PARTS = [
  { name: 'life', run: check_life },
  { name: 'starts', run: check_starts },
  { name: 'hold', run: check_hold },
];
const SIDE_BY_SIDE = 4;
const arg = (name) => (process.argv.find((argument) => argument.startsWith('--' + name + '=')) || '').split('=')[1];

function parts_wanted() {
  const only = arg('only');
  return only ? PARTS.filter((part) => only.split(',').includes(part.name)) : PARTS;
}

// One process: the seeds it is given, each part's answer a seed ({ key, index } or null), the port's milliseconds a part, and the notes.
async function work(seeds, parts) {
  const ref = await open_hold_2_ref();
  const env = env_hold_2();
  env.notes = [];
  const out = { found: {}, ms: {}, notes: env.notes };
  for (const part of parts) {
    out.found[part.name] = {};
    out.ms[part.name] = 0;
  }
  for (const seed of seeds) {
    env_seed(env, seed);
    const cells = pick_cells(env, seed);
    for (const part of parts) {
      const t0 = performance.now();
      out.found[part.name][seed] = part.run(env, ref, seed, cells);
      out.ms[part.name] += performance.now() - t0;
    }
  }
  return out;
}

function child(seeds) {
  return new Promise((resolve, reject) => {
    const args = ['--max-old-space-size=6000', new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(','),
      ...process.argv.filter((argument) => argument.startsWith('--only='))];
    const proc = spawn(process.execPath, args, { env: process.env });
    let text = '';
    proc.stdout.on('data', (chunk) => { text += chunk; });
    proc.stderr.on('data', (chunk) => process.stderr.write(chunk));
    proc.on('close', (code) => (code === 0 ? resolve(JSON.parse(text)) : reject(new Error('worker failed: ' + code))));
  });
}

function merged(list) {
  const all = { found: {}, ms: {}, notes: [] };
  for (const worker of list) {
    all.notes.push(...worker.notes);
    for (const [name, by] of Object.entries(worker.found)) Object.assign((all.found[name] ??= {}), by);
    for (const [name, ms] of Object.entries(worker.ms)) all.ms[name] = (all.ms[name] ?? 0) + ms;
  }
  return all;
}

async function main() {
  const parts = parts_wanted();
  if (process.argv.includes('--worker')) {
    process.stdout.write(JSON.stringify(await work(arg('seeds').split(',').map(Number), parts)));
    return;
  }
  const everyone = process.argv.includes('--all');
  const seeds = seeds_of(everyone, 'hold-2');
  const lane = (k) => seeds.filter((_s, i) => i % SIDE_BY_SIDE === k);
  const groups = everyone ? Array.from({ length: SIDE_BY_SIDE }, (_g, k) => lane(k)) : seeds.map((seed) => [seed]);
  const all = merged(await Promise.all(groups.map(child)));
  let code = 0;
  for (const part of parts) code |= await run_module('hold-2 ' + part.name, seeds, (seed) => all.found[part.name][seed]);
  code |= await run_module('hold-2', seeds,
    (seed) => parts.map((part) => all.found[part.name][seed]).find((difference) => difference) ?? null);
  for (const note of all.notes) console.log(note);
  console.log('port ms in all: ' + Object.entries(all.ms).map(([name, time]) => `${name} ${time.toFixed(0)}`).join(', '));
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
