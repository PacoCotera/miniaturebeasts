// The reference's reachableTile: the tile, or one beside it, is ground the explorer can reach. A pure read of the level; the finds and the
// check button's lead both ask it.
import { grid_reached } from '../state/grid.mjs';

export function near_reachable(lv, x, y) {
  const grid = lv.grid;
  return grid_reached(grid, x, y) | grid_reached(grid, x + 1, y) | grid_reached(grid, x - 1, y) | grid_reached(grid, x, y + 1)
    | grid_reached(grid, x, y - 1);
}
