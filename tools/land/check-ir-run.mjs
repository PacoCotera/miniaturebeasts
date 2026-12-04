// The IR checker's helpers (rewrite-land-ir-1-3): the cells a seed is checked on, the kinds'
// rank against the reference's compare, and the run
// of a whole region by the port alone (the Station's first whole figure of time and memory).
//   cells_pick(R, seed, G, n)   the cells of the home region checked: the home cell, up to three sea cells, up to three coast cells, then
//                               cells spread over the map, n in all (every cell when n is 320 or more)
//   rank_check(K)               null, or the first pair of kinds whose rank order is not the reference's compare of their words
//   region_run(seed, small, perf)   makes every cell of the home region through the chain (IR, bake, layout, fits) in this process and
//                               prints the time of each stage and process.memoryUsage at the end
import { open_ir_env, env_ir_seed } from './check-ir-env.mjs';
import { SLOT, layout_o } from './check-ir-cell.mjs';
import { land_ir } from '../../src/land/ir.mjs';
import { land_ir_words } from '../../src/land/ir-words.mjs';
import { land_bake } from '../../src/land/bake.mjs';
import { land_ir_read } from '../../src/land/placeir.mjs';
import { land_layout } from '../../src/land/layout.mjs';
import { land_fits } from '../../src/land/layout-fit.mjs';
import { land_lv_new } from '../../src/land/levels-cell.mjs';
import { MW, MH, ATLAS } from '../../src/land/realm-k.mjs';

const MAP_CELLS = 320;
const L_WATER = 4;
const BIOME_V = 3;
const HOME_REGION = SLOT[1] * ATLAS + SLOT[0];

export function cells_pick(reference, seed, world, count) {
  if (count >= MAP_CELLS) return Array.from({ length: MAP_CELLS }, (_, i) => i);
  const out = [];
  const add = (cell) => {
    if (cell >= 0 && cell < MAP_CELLS && !out.includes(cell) && out.length < count) out.push(cell);
  };
  add(world.spawns[0]);
  let k = 0;
  for (let cell = 0; cell < MAP_CELLS && k < 3; cell++) if (world.land[cell] === L_WATER) { add(cell); k++; }
  k = 0;
  for (let cell = 0; cell < MAP_CELLS && k < 3; cell++) if (world.coast && world.coast[cell] && world.land[cell] !== L_WATER) { add(cell);
    k++; }
  for (let cell = 7; out.length < count; cell += 16) add(cell % MAP_CELLS === 0 ? cell + 1 : cell % MAP_CELLS);
  for (let cell = 0; out.length < count && cell < MAP_CELLS; cell++) add(cell);
  return out;
}

export function rank_check(kinds) {
  const count = kinds.words.length;
  for (let first = 0; first < count; first++) {
    for (let second = 0; second < count; second++) {
      const want = kinds.words[first] < kinds.words[second] ? -1 : kinds.words[first] > kinds.words[second] ? 1 : 0;
      if (Math.sign(kinds.rank[first] - kinds.rank[second]) !== want)
        return { cell: -1, key: `rank of ${kinds.words[first]} against ${kinds.words[second]}`, index: first * count + second };
    }
  }
  return null;
}

// One cell through the chain; the time of each stage into t (ms).
function chain(env, perf, region, cell, times) {
  const slot_x = SLOT[0] * MW + (cell % MW);
  const slot_y = SLOT[1] * MH + Math.floor(cell / MW);
  let t0 = perf.now();
  const ir = land_ir_words(land_ir(env.E.C, slot_x, slot_y, BIOME_V, env.O));
  times.ir += perf.now() - t0;
  t0 = perf.now();
  const place = land_bake(ir, env.rules);
  times.bake += perf.now() - t0;
  t0 = perf.now();
  const read = land_ir_read(ir, place);
  const layout_in = layout_o(region, cell, env.E.C.seed);
  land_layout(place, read, env.lay, layout_in);
  land_fits(place, read, env.lay, layout_in);
  times.layout += perf.now() - t0;
}

export async function region_run(seed, small, perf) {
  const env = await open_ir_env(false);
  if (small) env.E.C.V = land_lv_new(env.E.C.rule, 1);
  const start = perf.now();
  env_ir_seed(env, seed);
  const times = { ir: 0, bake: 0, layout: 0 };
  const region = env.E.C.W.regions[HOME_REGION];
  let failed = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    try {
      chain(env, perf, region, cell, times);
    } catch (error) {
      failed++;
      console.log(`cell ${cell} threw: ${String(error.message).slice(0, 120)}`);
    }
  }
  const memory = process.memoryUsage();
  const mb = (x) => (x / 1048576).toFixed(0);
  console.log(`region seed ${seed}${small ? ' (small caches)' : ''}: ${MAP_CELLS - failed} of ${MAP_CELLS} cells in `
    + `${((perf.now() - start) / 1000).toFixed(0)} s (the seed's context included)`);
  console.log(`stages a cell: IR ${(times.ir / MAP_CELLS).toFixed(0)} ms, bake ${(times.bake / MAP_CELLS).toFixed(0)} ms, `
    + `layout and fits ${(times.layout / MAP_CELLS).toFixed(0)} ms`);
  console.log(`memory: rss ${mb(memory.rss)} MB, arrayBuffers ${mb(memory.arrayBuffers)} MB, heapUsed ${mb(memory.heapUsed)} MB `
    + '(of the Station\'s 1,024 MB)');
}
