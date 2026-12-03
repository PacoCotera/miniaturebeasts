// The sea part of the terrain-3 checker (rewrite-land-terrain-3-3): land_is_sea_cell and land_sea_terrain (src/land/sea.mjs) against the
// reference's isSeaCell and seaTerrain (gen7/sea.mjs).
//   check_sea_cells    isSeaCell for every cell of the realm and one ring beyond it
//   check_sea_terrain  seaTerrain for SEA_CELLS sea cells: most of them beside land (the coast), the rest anywhere in the sea
import { RW, RH } from '../../src/land/realm-k.mjs';
import { land_is_sea_cell, land_sea_terrain } from '../../src/land/sea.mjs';
import { diff_typed, fail, sampler } from './check-terrain-1-util.mjs';

const SEA_CELLS = 12;
const COAST_CELLS = 8;       // of them beside a cell that is no sea

export function check_sea_cells(E, ref, seed) {
  for (let Y = -1; Y <= RH; Y++) {
    for (let X = -1; X <= RW; X++) {
      const got = land_is_sea_cell(E.C, E.sea, X, Y) === 1;
      const want = ref.sea.isSeaCell(seed, X, Y);
      if (got !== want) return fail(`isSeaCell ${X},${Y}: reference ${want}, port ${got}`, Y * (RW + 2) + X);
    }
  }
  return null;
}

// The sea cells of the realm, the coast ones first (a sea cell with a land cell among its four neighbours) and the others after.
function sea_lists(E) {
  const coast = [];
  const open = [];
  for (let Y = 0; Y < RH; Y++) {
    for (let X = 0; X < RW; X++) {
      if (land_is_sea_cell(E.C, E.sea, X, Y) === 0) continue;
      const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => land_is_sea_cell(E.C, E.sea, X + dx, Y + dy) === 0);
      (beside ? coast : open).push([X, Y]);
    }
  }
  return { coast, open };
}

function sea_cells(E, seed) {
  const pick = sampler(seed * 41 + 9);
  const { coast, open } = sea_lists(E);
  const cells = [];
  for (let i = 0; i < SEA_CELLS; i++) {
    const list = i < COAST_CELLS && coast.length > 0 ? coast : open.length > 0 ? open : coast;
    if (list.length > 0) cells.push(list[pick(list.length)]);
  }
  return cells;
}

export function check_sea_terrain(E, ref, seed) {
  for (const [X, Y] of sea_cells(E, seed)) {
    const want = ref.sea.seaTerrain(seed, X, Y);
    const t0 = performance.now();
    land_sea_terrain(E.C, E.sea, X, Y);
    E.ms.sea += performance.now() - t0;
    const S = E.sea;
    if (S.x0 !== want.x0 || S.y0 !== want.y0 || S.w !== want.w || S.h !== want.h) return fail(`sea cell ${X},${Y}: origin or size`, -1);
    const d = diff_typed(S.terrain, want.terrain, `sea cell ${X},${Y}: terrain`);
    if (d) return d;
  }
  return null;
}
