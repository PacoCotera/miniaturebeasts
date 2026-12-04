// The land checker of the ground on top of raised land, a cell's terrain, the grass tone, the world readers and the sea cells
// (docs/land-maker-port.md, rule 7; job rewrite-land-terrain-3-3): src/land/tops.mjs, cell*.mjs, tone.mjs, world-read*.mjs and sea.mjs
// against the reference's topsOf, cellTerrain, toneField, worldTiles, worldGround, landOf, isSeaCell and seaTerrain
// (gen7/place.mjs lines 1059-1191, gen7/sea.mjs lines 1-53).
//   LAND_REF=<private copy> node tools/land/check-terrain-3.mjs [--all]
// The private copy at LAND_REF (parity/ref-unpack.sh) has the lines of check-terrain-3-taps.mjs (run it once: `LAND_REF=... node
// tools/land/check-terrain-3-taps.mjs`).
// The parts, one line each (a part is one row of PARTS, its code in the check-terrain-3-*.mjs file named there):
//   tops   topsOf alone and in the window's chain, on the terrain-2 checker's ten classes of cell (4 cells a class: 40 cells a seed)
//   cell   cellTerrain on the same 40 cells: every key, and the cache's proof (8 slots, 400 slots, a seeded walk of 1,500 cells)
//   tone   toneField on the area of each of those cells
//   world  worldTiles and worldGround on 50,000 seeded tiles a seed (beyond the world among them), the land record's readers and the ways
//   sea    isSeaCell for every cell of the realm and one ring beyond; seaTerrain for 12 sea cells a seed
// --all: the 48 seeds, in four processes side by side, and the line "terrain-3: 48 of 48 seeds equal".
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_ctx_new, land_ctx } from '../../src/land/ctx.mjs';
import { land_pairs_build } from '../../src/land/terrain-k.mjs';
import { land_window_new } from '../../src/land/window.mjs';
import { pick_cells } from './check-terrain-2-cells.mjs';
import { open_terrain_3, parts_env, PARTS } from './check-terrain-3-parts.mjs';
import { walk_misses } from './check-terrain-3-cell.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url);
const json = (file) => JSON.parse(readFileSync(new URL(file, RULES), 'utf8'));
const WORKERS = 4;
const PER = 4;        // the cells of each of the ten classes

function env_make() {
  land_pairs_build(json('set.json'), json('terrain.json'));
  const ctx = land_ctx_new(json('land-rule.json'), json('map-rules.json').tone.noise);
  const ms = {};
  for (const part of PARTS) ms[part.name] = 0;
  return { C: ctx, win: land_window_new(json('pieces.json').faceRows), ms, json };
}

// The worker: the seeds it is given; answers { found: { part: { seed: diff } }, ms, notes }.
async function work(seeds) {
  const ref = await open_terrain_3();
  const env = env_make();
  parts_env(env, ref);
  const found = {};
  for (const part of PARTS) found[part.name] = {};
  for (const seed of seeds) {
    land_ctx(seed, env.C);
    env.cache_seed = seed === seeds_of(false, 'terrain-3')[0] ? seed : -1;
    const cells = pick_cells(env.C, seed, PER);
    for (const part of PARTS) found[part.name][seed] = part.run(env, ref, seed, cells);
  }
  return { found, ms: env.ms, notes: [...env.cache, `tone: ${env.toneOn} tiles of tone in the areas compared`,
    `tops: ${env.topsOn} tiles with a top, ${env.pathOn} of them a path top, in the windows compared`] };
}

function spawn_worker(seeds) {
  return new Promise((resolve, reject) => {
    const args = [new URL(import.meta.url).pathname, '--worker', '--seeds=' + seeds.join(',')];
    const child = spawn(process.execPath, args, { env: process.env });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.stderr.on('data', (chunk) => process.stderr.write(chunk));
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error('worker failed: ' + code))));
  });
}

function merge(parts) {
  const all = { found: {}, ms: {}, notes: [] };
  for (const part of parts) {
    all.notes.push(...part.notes);
    for (const [name, by] of Object.entries(part.found)) Object.assign((all.found[name] = all.found[name] || {}), by);
    for (const [name, ms] of Object.entries(part.ms)) all.ms[name] = (all.ms[name] || 0) + ms;
  }
  return all;
}

const arg = (name) => (process.argv.find((argument) => argument.startsWith('--' + name + '=')) || '').split('=')[1];

async function main() {
  if (process.argv.includes('--worker')) {
    process.stdout.write(JSON.stringify(await work(arg('seeds').split(',').map(Number))));
    return;
  }
  const everyone = process.argv.includes('--all');
  const seeds = seeds_of(everyone, 'terrain-3');
  const slices = everyone ? Array.from({ length: WORKERS }, (_, worker) => seeds.filter((_s, i) => i % WORKERS === worker)) : [seeds];
  const all = merge(await Promise.all(slices.map((slice) => (everyone ? spawn_worker(slice) : work(slice)))));
  let code = 0;
  for (const part of PARTS) code |= await run_module('terrain-3 ' + part.name, seeds, (seed) => all.found[part.name][seed]);
  parts_line('terrain-3', PARTS.map((part) => part.name));
  const whole = (seed) => PARTS.map((part) => all.found[part.name][seed]).find((difference) => difference) || null;
  code |= await run_module('terrain-3', seeds, whole);
  for (const note of all.notes) console.log(note);
  const slot_counts = [54, 64, 96, 128, 192, 256, 320, 400];
  console.log('windows a region bake makes (each cell read with its eight, row by row; 396 cells are read): ' +
    slot_counts.map((slots) => `${slots} slots ${walk_misses(slots, 2, 2)}`).join(', '));
  console.log('port ms in all: ' + Object.entries(all.ms).map(([name, time]) => `${name} ${time.toFixed(0)}`).join(', '));
  console.log('reference ' + ref_root());
  process.exit(code);
}

main();
