// The sea part of the terrain-3 checker (rewrite-land-terrain-3-3): land_is_sea_cell and land_sea_terrain (src/land/sea.mjs) against the
// reference's isSeaCell and seaTerrain (gen7/sea.mjs).
//   check_sea_cells    isSeaCell for every cell of the realm and one ring beyond it
//   check_sea_terrain  seaTerrain for SEA_CELLS sea cells: most of them beside land (the coast), the rest anywhere in the sea
import { RW, RH } from '../../src/land/realm-k.mjs';
import { land_is_sea_cell, land_sea_terrain } from '../../src/land/sea.mjs';
import { diff_typed, fail, sampler } from './check-terrain-1-util.mjs';

const SEA_CELLS = 12;
const COAST_CELLS = 8;       // of them beside a cell that is no sea

export function check_sea_cells(env, ref, seed) {
  for (let slot_y = -1; slot_y <= RH; slot_y++) {
    for (let slot_x = -1; slot_x <= RW; slot_x++) {
      const got = land_is_sea_cell(env.C, env.sea, slot_x, slot_y) === 1;
      const want = ref.sea.isSeaCell(seed, slot_x, slot_y);
      if (got !== want) return fail(`isSeaCell ${slot_x},${slot_y}: reference ${want}, port ${got}`, slot_y * (RW + 2) + slot_x);
    }
  }
  return null;
}

// The sea cells of the realm, the coast ones first (a sea cell with a land cell among its four neighbours) and the others after.
function sea_lists(env) {
  const coast = [];
  const open = [];
  for (let slot_y = 0; slot_y < RH; slot_y++) {
    for (let slot_x = 0; slot_x < RW; slot_x++) {
      if (land_is_sea_cell(env.C, env.sea, slot_x, slot_y) === 0) continue;
      const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => land_is_sea_cell(env.C, env.sea, slot_x + dx, slot_y
        + dy) === 0);
      (beside ? coast : open).push([slot_x, slot_y]);
    }
  }
  return { coast, open };
}

function sea_cells(env, seed) {
  const pick = sampler(seed * 41 + 9);
  const { coast, open } = sea_lists(env);
  const cells = [];
  for (let i = 0; i < SEA_CELLS; i++) {
    const list = i < COAST_CELLS && coast.length > 0 ? coast : open.length > 0 ? open : coast;
    if (list.length > 0) cells.push(list[pick(list.length)]);
  }
  return cells;
}

export function check_sea_terrain(env, ref, seed) {
  for (const [slot_x, slot_y] of sea_cells(env, seed)) {
    const want = ref.sea.seaTerrain(seed, slot_x, slot_y);
    const t0 = performance.now();
    land_sea_terrain(env.C, env.sea, slot_x, slot_y);
    env.ms.sea += performance.now() - t0;
    const sea = env.sea;
    if (sea.x0 !== want.x0 || sea.y0 !== want.y0 || sea.w !== want.w
      || sea.h !== want.h) return fail(`sea cell ${slot_x},${slot_y}: origin or size`, -1);
    const difference = diff_typed(sea.terrain, want.terrain, `sea cell ${slot_x},${slot_y}: terrain`);
    if (difference) return difference;
  }
  return null;
}
