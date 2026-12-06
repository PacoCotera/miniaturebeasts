// What the page asks of the world for a place's layout, and the baker writes into the place's grid (reference gen7/world7.mjs layout7:
// `coastWater` and `raisedFn`; gen7/place.mjs raisedAt; tools/bake-place.mjs gridOf). Both are functions of the world's tiles alone, so a
// place and its neighbour answer the same for a tile they share.
//   land_raised_grid(context, cell_x, cell_y, out)   the byte of each tile of the cell (cell_x, cell_y): 1 on raised land, where a walk
//                                        lifts the veil six tiles round, not four; into out (CW x CH bytes, in rows of CW)
//   land_coast_water(context, cell_x, cell_y, x, y)   1 when the tile (x, y) of the cell is water within the coast band:
//                                        the coast's wide water, no way across.
import { CW, CH } from './levels-k.mjs';
import { land_raised } from './levels-cell.mjs';
import { land_inland } from './levels-coast.mjs';
import { COAST_REACH } from './ctx-k.mjs';

export function land_raised_grid(context, cell_x, cell_y, out) {
  for (let y = 0; y < CH; y++) {
    for (let x = 0; x < CW; x++) out[y * CW + x] = land_raised(context.V, cell_x * CW + x, cell_y * CH + y) ? 1 : 0;
  }
}

// The distance to the coast needs no seed: the band is the realm's border, the same for every seed. The context is handed in all the same,
// as it is to land_raised_grid, so a caller asks both the same way.
export function land_coast_water(context, cell_x, cell_y, x, y) {
  return land_inland(cell_x * CW + x, cell_y * CH + y) < COAST_REACH ? 1 : 0;
}
