// The levels checker, second half (docs/land-maker-port.md, rule 7; job rewrite-land-levels-2): gen7/levels.mjs lines 721-1374 beside
// src/land/levels-window*, -sites*, -banks*, -cell and -probe, every number by its bits.
//   node tools/land/check-levels-2.mjs [--all] [--cells N] [--full K] [--probe N] [--shard i/n] [--part stages|cells|cache]
// 1 seed by default (tools/land/ref.mjs), the 48 with --all. --cells N checks every Nth cell of a seed
// (1: every cell; default 20 for 3 seeds, else 3);
// --full K checks every cell of the first K seeds with --all (default 6); --probe N takes one edge in N for the probes (default 1).
// The reference tree is LAND_REF: the private copy made by
//   bash parity/ref-unpack.sh /tmp/<id>/refx-land && node tools/land/check-levels-2-ref.mjs /tmp/<id>/refx-land
// (the export lines and the tap line; the stages part needs them, the rest runs on the tree as it is).
// Per seed: regionBanks of the 25 regions on new records; levelCell, the pocket and bank ways up, tileLevel, loweredAt, raised (50,000
// tiles) and
// the window's sites for the cells; findWayup for every stair; the two probes on every edge between dry cells. The first seed also reads a
// seeded order of cells through the small caches (the second size); the stages part runs the pipeline's stages alone on the tapped inputs.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { open_seed } from './check-levels-2-open.mjs';
import { cells_of, cells_check, wayups_check } from './check-levels-2-cells.mjs';
import { banks_check, probe_check } from './check-levels-2-banks.mjs';
import { cache_check } from './check-levels-2-cache.mjs';
import { stages_check } from './check-levels-2-stages.mjs';

// The stages part runs on the first six seeds of the list (three caught too little: the review's BANK_PART, STAIR_RIM and BANK_MARGIN
// mutations); the default list is shorter, so it runs on all of it.
const STAGE_SEEDS = 6;

function option(args, name, fallback) {
  const at = args.indexOf(name);
  return at >= 0 ? Number(args[at + 1]) : fallback;
}

async function open_ref() {
  const prefix = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const levels = await import(pathToFileURL(prefix + 'gen7/levels.mjs').href);
  const region = await import(pathToFileURL(prefix + 'gen7/region.mjs').href);
  return { levels, region, P: prefix };
}

function say(stats, t0) {
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  console.log(`levels-2 checked: ${stats.cells} cells, ${stats.tiles} tiles, ${stats.wayups} wayups (${stats.standing} standing), `
    + `${stats.regions} regions with ${stats.banks} banks, ${stats.edges} edges, ${secs} s`);
}

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const part = args.includes('--part') ? args[args.indexOf('--part') + 1] : 'all';
  const step = option(args, '--cells', all ? 3 : 20);
  const full = option(args, '--full', all ? 6 : 0);
  const every = option(args, '--probe', 1);
  const ref = await open_ref();
  const stats = { cells: 0, tiles: 0, wayups: 0, standing: 0, regions: 0, banks: 0, edges: 0 };
  const seeds = seeds_of(all, 'levels-2');
  const t0 = Date.now();
  const ran = [];
  let code = 0;
  if (part === 'stages') {
    code = await stages_check(ref, seeds.slice(0, STAGE_SEEDS));
    parts_line('levels-2', ['stages']);
    return code;
  }
  if (part === 'all' || part === 'cache') {
    code |= await cache_check(ref, seeds[0]);
    ran.push('cache');
  }
  if (part === 'cache') {
    parts_line('levels-2', ran);
    return code;
  }
  const check = (seed) => {
    const opened = open_seed(ref, seed, 0);
    const k = seeds.indexOf(seed);
    return banks_check(ref, opened, stats) || cells_check(ref, opened, cells_of(k < full ? 1 : step), stats) || wayups_check(ref, opened,
      stats) ||
        probe_check(ref, opened, every, stats);
  };
  // --shard i/n: only the seeds at the places i, i + n, ... of the list (each seed's cells are chosen by its place in the whole list)
  const at = args.indexOf('--shard');
  const sh = at >= 0 ? args[at + 1].split('/').map(Number) : [0, 1];
  const mine = seeds.filter((seed, i) => i % sh[1] === sh[0]);
  code |= await run_module('levels-2', mine, check);
  say(stats, t0);
  ran.push('seeds');
  if (part === 'all') {
    code |= await stages_check(ref, seeds.slice(0, STAGE_SEEDS));
    ran.push('stages');
  }
  parts_line('levels-2', ran);
  return code;
}

process.exitCode = await main();
