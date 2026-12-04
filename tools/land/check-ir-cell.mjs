// One cell of the IR checker (rewrite-land-ir-1-3): the reference's own path from the seed (bakedCell: its IR and its place, then layout7)
// beside the port's (land_ir, land_ir_words, land_bake, land_layout), every part compared whole.
//   cell_check(W, seed, cell, res)   adds the cell to res: the first difference of each part (res.first.<part> = { cell, key, index } or
//                                    null) and the time of both paths
// The parts: ir (every key of the IR as the reference's object: terrain, top, tone, props,
// decals, the hold's lists, every one, typed arrays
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
  return JSON.parse(JSON.stringify(x, (k, value) => (ArrayBuffer.isView(value) ? Array.from(value) : value)));
}

function grid_of(lay) {
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = lay[k];
  return plain(grid);
}

function note(res, part, cell, difference) {
  if (difference !== null && res.first[part] === null) res.first[part] = { cell, key: difference.key, index: difference.index };
}

function ir_part(ref, mine) {
  const key = deep_diff(ref, mine, '', true);
  return key === null ? null : { key, index: -1 };
}

// The layout's record `layout_in` of a cell of the home region `region` the port made: the region's own land, its spawn cells
// (the first nsp of the list), its gate and deep cells.
export function layout_o(region, cell, seed) {
  return { key: String(cell), cell, land: region.land[cell], spawns: region.spawns.subarray(0, region.nsp), gate: region.gate, deep
    : region.deep, seed, shut: 0 };
}

// The layout of the port's place against the reference's own, no side shut.
function layout_part(env, cell, place, ir, refGrid) {
  const layout_in = layout_o(env.E.C.W.regions[HOME_REGION], cell, env.E.C.seed);
  const lay = land_layout(place, land_ir_read(ir, place), env.lay, layout_in);
  return diff_record(refGrid, land_grid(lay));
}

// raisedFn and coastWater of the reference's layout on every tile of the cell, against the port's two functions.
function raised_part(env, slot_x, slot_y, refLay) {
  const out = new Uint8Array(CW * CH);
  land_raised_grid(env.E.C, slot_x, slot_y, out);
  for (let i = 0; i < CW * CH; i++) {
    const x = i % CW;
    const y = (i / CW) | 0;
    if (out[i] !== (refLay.raisedFn(x, y) ? 1 : 0)) return { key: 'raised', index: i };
    if (land_coast_water(env.E.C, slot_x, slot_y, x, y) !== (refLay.coastWater(x, y) ? 1 : 0)) return { key: 'coastWater', index: i };
  }
  return null;
}

export function cell_check(env, seed, cell, res) {
  const reference = env.R;
  const slot_x = SLOT[0] * MW + (cell % MW);
  const slot_y = SLOT[1] * MH + Math.floor(cell / MW);
  let started = performance.now();
  const baked = reference.w7.bakedCell(reference.ctx, seed, SLOT, cell, BIOME_V);
  res.ms_ref += performance.now() - started;
  started = performance.now();
  const ir = land_ir_words(land_ir(env.E.C, slot_x, slot_y, BIOME_V, env.O));
  res.ms_port += performance.now() - started;
  note(res, 'ir', cell, ir_part(baked.ir, ir));
  const place = land_bake(structuredClone(ir), env.rules);
  note(res, 'bake', cell, place_diff(place, baked.place));
  const world = reference.w7.genWorld7(seed, SLOT);
  const read = reference.baked.readBaked(reference.baked.writeBaked(baked.ir, baked.place, { seed, cell }));
  const refLay = reference.w7.layout7(reference.ctx, world, seed, SLOT, String(cell), () => false, BIOME_V, read);
  note(res, 'layout', cell, layout_part(env, cell, place, ir, grid_of(refLay)));
  note(res, 'raised', cell, raised_part(env, slot_x, slot_y, refLay));
  res.cells++;
}
