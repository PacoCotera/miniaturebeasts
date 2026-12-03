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
const arg = (name) => (process.argv.find((a) => a.startsWith('--' + name + '=')) || '').split('=')[1];

function parts_wanted() {
  const only = arg('only');
  return only ? PARTS.filter((p) => only.split(',').includes(p.name)) : PARTS;
}

// The worker: the seeds it is given; answers { found: { part: { seed: diff } }, ms, notes }.
async function work(seeds, parts) {
  const ref = await open_hold_ref();
  const E = env_make();
  E.notes = [];
  const found = {};
  for (const p of parts) {
    found[p.name] = {};
    E.ms[p.name] = 0;
  }
  for (const seed of seeds) {
    env_seed(E, seed);
    const cells = pick_cells(E, seed);
    for (const p of parts) {
      const t0 = performance.now();
      found[p.name][seed] = p.run(E, ref, seed, cells);
      E.ms[p.name] += performance.now() - t0;
    }
  }
  return { found, ms: E.ms, notes: E.notes };
}

function spawn_worker(seeds) {
  return new Promise((resolve, reject) => {
    const args = ['--max-old-space-size=6000', new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(','),
      ...process.argv.filter((a) => a.startsWith('--only='))];
    const child = spawn(process.execPath, args, { env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => process.stderr.write(d));
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error('worker failed: ' + code))));
  });
}

function merge(list) {
  const all = { found: {}, ms: {}, notes: [] };
  for (const p of list) {
    all.notes.push(...p.notes);
    for (const [name, by] of Object.entries(p.found)) Object.assign((all.found[name] = all.found[name] || {}), by);
    for (const [name, ms] of Object.entries(p.ms)) all.ms[name] = (all.ms[name] || 0) + ms;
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
  const slices = everyone ? Array.from({ length: WORKERS }, (_, w) => seeds.filter((_s, i) => i % WORKERS === w)) : seeds.map((s) => [s]);
  const all = merge(await Promise.all(slices.map((s) => spawn_worker(s))));
  let code = 0;
  for (const p of parts) code |= await run_module('hold-1 ' + p.name, seeds, (seed) => all.found[p.name][seed]);
  const whole = (seed) => parts.map((p) => all.found[p.name][seed]).find((d) => d) || null;
  code |= await run_module('hold-1', seeds, whole);
  for (const n of all.notes) console.log(n);
  console.log('port ms in all: ' + Object.entries(all.ms).map(([n, v]) => `${n} ${v.toFixed(0)}`).join(', '));
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
