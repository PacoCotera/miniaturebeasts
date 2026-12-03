// One cell of the IR checker (rewrite-land-ir-1-3): the reference's own path from the seed (bakedCell: its IR and its place, then layout7)
// beside the port's (land_ir, land_ir_words, land_bake, land_layout), every part compared whole.
//   cell_check(W, seed, cell, res)   adds the cell to res: the first difference of each part (res.first.<part> = { cell, key, index } or
//                                    null) and the time of both paths
// The parts: ir (every key of the IR as the reference's object: terrain, top, tone, props, decals, the hold's lists, every one, typed arrays
// by their kind and numbers, doubles by their bits), bake (land_bake of the port's IR against the reference's place), layout (land_layout
// of that place against layout7 with no side shut, every key of the grid), raised (land_raised_grid against raisedFn, land_coast_water
// against coastWater, every tile).
import { performance } from 'node:perf_hooks';
import { diff_record } from './ref.mjs';
import { deep_diff, place_diff } from './check-bake.mjs';
import { land_ir } from '../../src/land/ir.mjs';
import { land_ir_words } from '../../src/land/ir-words.mjs';
import { land_raised_grid, land_coast_water } from '../../src/land/ir-grid.mjs';
import { land_bake } from '../../src/land/bake.mjs';
import { land_ir_read } from '../../src/land/placeir.mjs';
import { land_layout, land_grid } from '../../src/land/layout.mjs';
import { MW, MH, ATLAS } from '../../src/land/realm-k.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';

export const SLOT = [2, 2];   // the home region's slot
export const BIOME_V = 3;     // the playtest seeds' kind version
const HOME_REGION = SLOT[1] * ATLAS + SLOT[0];
const GRID_KEYS = ['w', 'h', 'name', 'cave', 'shade', 'tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId',
  'mainComp', 'compOfSide', 'spawnPt', 'openings', 'spawns', 'feats', 'stamps', 'strikes', 'signs', 'traces', 'findSlots', 'podSlots'];
export const PARTS = ['ir', 'bake', 'layout', 'raised'];

// A grid as plain data: typed arrays as arrays, functions left out (what the baker writes of it).
function plain(x) {
  return JSON.parse(JSON.stringify(x, (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v)));
}

function grid_of(lay) {
  const g = {};
  for (const k of GRID_KEYS) g[k] = lay[k];
  return plain(g);
}

function note(res, part, cell, d) {
  if (d !== null && res.first[part] === null) res.first[part] = { cell, key: d.key, index: d.index };
}

function ir_part(ref, mine) {
  const key = deep_diff(ref, mine, '', true);
  return key === null ? null : { key, index: -1 };
}

// The layout's record `o` of a cell of the home region G the port made: the region's own land, its spawn cells (the first nsp of the list),
// its gate and deep cells.
export function layout_o(G, cell, seed) {
  return { key: String(cell), cell, land: G.land[cell], spawns: G.spawns.subarray(0, G.nsp), gate: G.gate, deep: G.deep, seed, shut: 0 };
}

// The layout of the port's place against the reference's own, no side shut.
function layout_part(W, cell, place, ir, refGrid) {
  const o = layout_o(W.E.C.W.regions[HOME_REGION], cell, W.E.C.seed);
  const lay = land_layout(place, land_ir_read(ir, place), W.lay, o);
  return diff_record(refGrid, land_grid(lay));
}

// raisedFn and coastWater of the reference's layout on every tile of the cell, against the port's two functions.
function raised_part(W, X, Y, refLay) {
  const out = new Uint8Array(CW * CH);
  land_raised_grid(W.E.C, X, Y, out);
  for (let i = 0; i < CW * CH; i++) {
    const x = i % CW;
    const y = (i / CW) | 0;
    if (out[i] !== (refLay.raisedFn(x, y) ? 1 : 0)) return { key: 'raised', index: i };
    if (land_coast_water(W.E.C, X, Y, x, y) !== (refLay.coastWater(x, y) ? 1 : 0)) return { key: 'coastWater', index: i };
  }
  return null;
}

export function cell_check(W, seed, cell, res) {
  const R = W.R;
  const X = SLOT[0] * MW + (cell % MW);
  const Y = SLOT[1] * MH + Math.floor(cell / MW);
  let t = performance.now();
  const b = R.w7.bakedCell(R.ctx, seed, SLOT, cell, BIOME_V);
  res.ms_ref += performance.now() - t;
  t = performance.now();
  const ir = land_ir_words(land_ir(W.E.C, X, Y, BIOME_V, W.O));
  res.ms_port += performance.now() - t;
  note(res, 'ir', cell, ir_part(b.ir, ir));
  const place = land_bake(structuredClone(ir), W.rules);
  note(res, 'bake', cell, place_diff(place, b.place));
  const G = R.w7.genWorld7(seed, SLOT);
  const read = R.baked.readBaked(R.baked.writeBaked(b.ir, b.place, { seed, cell }));
  const refLay = R.w7.layout7(R.ctx, G, seed, SLOT, String(cell), () => false, BIOME_V, read);
  note(res, 'layout', cell, layout_part(W, cell, place, ir, grid_of(refLay)));
  note(res, 'raised', cell, raised_part(W, X, Y, refLay));
  res.cells++;
}
