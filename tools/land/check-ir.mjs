// The IR's checker (docs/land-maker-port.md, rule 7; job rewrite-land-ir-1-3): the first checker
// that runs the port from the seed alone against
// the reference from the seed alone. For a seed and a cell: the reference's `bakedCell(ctx, seed, [2, 2], cell, 3).ir` beside the port's
// land_ir written as the reference's object (land_ir_words), every key; then the port's chain
// to its end: land_bake of the port's IR against
// the reference's place, land_layout against layout7 with no side shut, and `raised` and `coastWater` on every tile. Parts, one line each:
//   ir, rank (the kinds' rank against the reference's compare of the words, every pair), bake, layout, raised
//   node tools/land/check-ir.mjs [--all] [--cells N]    default 3 seeds and 20 cells each (the home cell, sea cells, coast cells and cells
//                                                       spread over the map); --all: the 48 seeds and all 320 cells, four seeds at a time
//   node tools/land/check-ir.mjs --worker <seed> <cells>   one seed in this process: prints one RESULT line (the way the parent runs it)
//   node tools/land/check-ir.mjs --region <seed> [--small]  the port alone over the 320 cells of the home region in one process: the time,
//                                                       then rss and arrayBuffers (--small: the levels' small caches, land_lv_new(rule, 1))
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs): the checker needs no export or tap line in it.
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { seeds_of, run_module, parts_line } from './ref.mjs';
import { open_ir_env, env_ir_seed } from './check-ir-env.mjs';
import { cell_check, PARTS, SLOT } from './check-ir-cell.mjs';
import { cells_pick, rank_check, region_run } from './check-ir-run.mjs';

const PARALLEL = 4;
const CELLS = 320;

async function check_seed(seed, count) {
  const env = await open_ir_env();
  env_ir_seed(env, seed);
  const world = env.R.w7.genWorld7(seed, SLOT);
  const res = { seed, cells: 0, ms_ref: 0, ms_port: 0,
    first: { rank: rank_check(env.O.K), ir: null, bake: null, layout: null, raised: null } };
  for (const cell of cells_pick(env.R, seed, world, count)) {
    try {
      cell_check(env, seed, cell, res);
    } catch (error) {
      res.first.ir = res.first.ir || { cell, key: 'threw: ' + String(error.stack).slice(0, 300), index: -1 };
    }
  }
  return res;
}

function run_worker(seed, cells) {
  return new Promise((resolve) => {
    const part = spawn(process.execPath, [new URL(import.meta.url).pathname, '--worker', String(seed), String(cells)], { env
      : process.env });
    let out = '';
    part.stdout.on('data', (chunk) => { out += chunk; });
    part.stderr.on('data', (chunk) => { out += chunk; });
    part.on('close', () => {
      const line = out.split('\n').find((line) => line.startsWith('RESULT '));
      const dead = { cell: -1, key: 'worker failed: ' + out.slice(-300), index: -1 };
      resolve(line ? JSON.parse(line.slice(7)) : { seed, cells: 0, ms_ref: 0, ms_port: 0,
        first: { rank: dead, ir: dead, bake: dead, layout: dead, raised: dead } });
    });
  });
}

async function run_parallel(seeds, cells) {
  const results = {};
  let next = 0;
  const lane = async () => {
    while (next < seeds.length) {
      const seed = seeds[next++];
      results[seed] = await run_worker(seed, cells);
      console.log(`seed ${seed}: ${results[seed].cells} cells`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

function first_of(result, part) {
  const first = result.first[part];
  return first === null ? null : { key: `cell ${first.cell} ${first.key}`, index: first.index };
}

async function report(seeds, results) {
  let code = 0;
  for (const part of ['rank', ...PARTS]) code |= await run_module(`ir ${part}`, seeds, (seed) => first_of(results[seed], part));
  const all = seeds.reduce((sum, seed) => sum + results[seed].cells, 0) || 1;
  const sum = (key) => seeds.reduce((sum, seed) => sum + results[seed][key], 0);
  console.log(`ir: ${all} cells; time a cell: port ${(sum('ms_port') / all).toFixed(0)} ms (the IR and its words), `
    + `the reference ${(sum('ms_ref') / all).toFixed(0)} ms (the IR and the bake)`);
  const bad = seeds.find((seed) => ['rank', ...PARTS].some((part) => results[seed].first[part] !== null));
  code |= await run_module('ir', seeds, (seed) => (seed === bad ? { key: 'see the parts above', index: -1 } : null));
  parts_line('ir', ['rank', ...PARTS]);
  return code;
}

async function main() {
  const argv = process.argv.slice(2);
  const all = argv.includes('--all');
  if (argv[0] === '--worker') {
    console.log('RESULT ' + JSON.stringify(await check_seed(Number(argv[1]), Number(argv[2]))));
    return 0;
  }
  if (argv[0] === '--region') {
    await region_run(Number(argv[1]), argv.includes('--small'), performance);
    return 0;
  }
  const count = argv.includes('--cells') ? Number(argv[argv.indexOf('--cells') + 1]) : 20;
  const seeds = seeds_of(all, 'ir');
  const results = await run_parallel(seeds, all ? CELLS : count);
  return report(seeds, results);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();
