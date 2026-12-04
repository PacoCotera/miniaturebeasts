// The land checker of the places' ways in, landmarks, plans, mask and content (docs/land-maker-port.md, rule 7; job
// rewrite-land-hold-1-3): src/land/openings.mjs, landmarks*.mjs, plan*.mjs and content*.mjs against the reference's openingsOf
// (gen7/hold.mjs),
// landmarksOf (gen7/landmarks.mjs), planOf, maskFn and contentOf (gen7/places.mjs).
//   LAND_REF=<private copy> node tools/land/check-hold-1.mjs [--all] [--only=name,name]
// The private copy at LAND_REF is made by parity/ref-unpack.sh; it needs no tap line of this checker's (the reference's functions
// are exported as they are).
// The parts, one line each (the code of a part is the check-hold-1-<name>.mjs file in PARTS of check-hold-1-parts.mjs):
//   openings    openingsOf for every land cell of the home region and 40 cells of the others, on the reference's terrain and on the port's
// --all: the 48 seeds, four processes side by side, and the line "hold-1: 48 of 48 seeds equal".
import { spawn } from 'node:child_process';
import { ref_root, seeds_of, run_module } from './ref.mjs';
import { open_hold_ref, env_make, env_seed, pick_cells } from './check-hold-1-env.mjs';
import { PARTS } from './check-hold-1-parts.mjs';

const WORKERS = 4;
const arg = (name) => (process.argv.find((argument) => argument.startsWith('--' + name + '=')) || '').split('=')[1];

function parts_wanted() {
  const only = arg('only');
  return only ? PARTS.filter((part) => only.split(',').includes(part.name)) : PARTS;
}

// The worker: the seeds it is given; answers { found: { part: { seed: diff } }, ms, notes }.
async function work(seeds, parts) {
  const ref = await open_hold_ref();
  const env = env_make();
  env.notes = [];
  const found = {};
  for (const part of parts) {
    found[part.name] = {};
    env.ms[part.name] = 0;
  }
  for (const seed of seeds) {
    env_seed(env, seed);
    const cells = pick_cells(env, seed);
    for (const part of parts) {
      const t0 = performance.now();
      found[part.name][seed] = part.run(env, ref, seed, cells);
      env.ms[part.name] += performance.now() - t0;
    }
  }
  return { found, ms: env.ms, notes: env.notes };
}

function spawn_worker(seeds) {
  return new Promise((resolve, reject) => {
    const args = ['--max-old-space-size=6000', new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(','),
      ...process.argv.filter((argument) => argument.startsWith('--only='))];
    const child = spawn(process.execPath, args, { env: process.env });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error('worker failed: ' + code))));
  });
}

function merge(list) {
  const all = { found: {}, ms: {}, notes: [] };
  for (const part of list) {
    all.notes.push(...part.notes);
    for (const [name, by] of Object.entries(part.found)) Object.assign((all.found[name] = all.found[name] || {}), by);
    for (const [name, ms] of Object.entries(part.ms)) all.ms[name] = (all.ms[name] || 0) + ms;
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
  const seeds = seeds_of(everyone);
  const slices = everyone ? Array.from({ length: WORKERS }, (_, worker) => seeds.filter((_s, i) => i % WORKERS === worker))
    : seeds.map((seed) => [seed]);
  const all = merge(await Promise.all(slices.map((slice) => spawn_worker(slice))));
  let code = 0;
  for (const part of parts) code |= await run_module('hold-1 ' + part.name, seeds, (seed) => all.found[part.name][seed]);
  const whole = (seed) => parts.map((part) => all.found[part.name][seed]).find((difference) => difference) || null;
  code |= await run_module('hold-1', seeds, whole);
  for (const note of all.notes) console.log(note);
  console.log('port ms in all: ' + Object.entries(all.ms).map(([name, time]) => `${name} ${time.toFixed(0)}`).join(', '));
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
