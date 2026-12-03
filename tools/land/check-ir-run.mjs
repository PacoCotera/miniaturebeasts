// The IR checker's helpers (rewrite-land-ir-1-3): the cells a seed is checked on, the kinds' rank against the reference's compare, and the run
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

export function cells_pick(R, seed, G, n) {
  if (n >= MAP_CELLS) return Array.from({ length: MAP_CELLS }, (_, i) => i);
  const out = [];
  const add = (c) => {
    if (c >= 0 && c < MAP_CELLS && !out.includes(c) && out.length < n) out.push(c);
  };
  add(G.spawns[0]);
  let k = 0;
  for (let c = 0; c < MAP_CELLS && k < 3; c++) if (G.land[c] === L_WATER) { add(c); k++; }
  k = 0;
  for (let c = 0; c < MAP_CELLS && k < 3; c++) if (G.coast && G.coast[c] && G.land[c] !== L_WATER) { add(c); k++; }
  for (let c = 7; out.length < n; c += 16) add(c % MAP_CELLS === 0 ? c + 1 : c % MAP_CELLS);
  for (let c = 0; out.length < n && c < MAP_CELLS; c++) add(c);
  return out;
}

export function rank_check(K) {
  const n = K.words.length;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const want = K.words[a] < K.words[b] ? -1 : K.words[a] > K.words[b] ? 1 : 0;
      if (Math.sign(K.rank[a] - K.rank[b]) !== want) return { cell: -1, key: `rank of ${K.words[a]} against ${K.words[b]}`, index: a * n + b };
    }
  }
  return null;
}

// One cell through the chain; the time of each stage into t (ms).
function chain(W, perf, G, cell, t) {
  const X = SLOT[0] * MW + (cell % MW);
  const Y = SLOT[1] * MH + Math.floor(cell / MW);
  let t0 = perf.now();
  const ir = land_ir_words(land_ir(W.E.C, X, Y, BIOME_V, W.O));
  t.ir += perf.now() - t0;
  t0 = perf.now();
  const place = land_bake(ir, W.rules);
  t.bake += perf.now() - t0;
  t0 = perf.now();
  const read = land_ir_read(ir, place);
  const o = layout_o(G, cell, W.E.C.seed);
  land_layout(place, read, W.lay, o);
  land_fits(place, read, W.lay, o);
  t.layout += perf.now() - t0;
}

export async function region_run(seed, small, perf) {
  const W = await open_ir_env(false);
  if (small) W.E.C.V = land_lv_new(W.E.C.rule, 1);
  const start = perf.now();
  env_ir_seed(W, seed);
  const t = { ir: 0, bake: 0, layout: 0 };
  const G = W.E.C.W.regions[HOME_REGION];
  let failed = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    try {
      chain(W, perf, G, cell, t);
    } catch (e) {
      failed++;
      console.log(`cell ${cell} threw: ${String(e.message).slice(0, 120)}`);
    }
  }
  const m = process.memoryUsage();
  const mb = (x) => (x / 1048576).toFixed(0);
  console.log(`region seed ${seed}${small ? ' (small caches)' : ''}: ${MAP_CELLS - failed} of ${MAP_CELLS} cells in ${((perf.now() - start) / 1000).toFixed(0)} s (the seed's context included)`);
  console.log(`stages a cell: IR ${(t.ir / MAP_CELLS).toFixed(0)} ms, bake ${(t.bake / MAP_CELLS).toFixed(0)} ms, layout and fits ${(t.layout / MAP_CELLS).toFixed(0)} ms`);
  console.log(`memory: rss ${mb(m.rss)} MB, arrayBuffers ${mb(m.arrayBuffers)} MB, heapUsed ${mb(m.heapUsed)} MB (of the Station's 1,024 MB)`);
}
