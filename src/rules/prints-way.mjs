// The way of a wild one's night over the camp (rules/prints.mjs, the morning find): the tiles of her walk, nearest the camp first.
import { CAMP_RING } from '../data/prints.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { grid_holds } from '../state/grid.mjs';
import { cheb } from './cheb.mjs';

// The tile of the way down the walking distance `field`, one step on from tile `at` (y * TILE_KEY + x) that has `steps` steps to go: the
// first neighbour (up, down, left, right) nearer the target, or -1.
function way_next(lv, field, at, steps) {
  const width = lv.grid.width;
  for (let dir = 0; dir < 4; dir++) {
    const x = (at % TILE_KEY) + DIR_DX[dir];
    const y = ((at / TILE_KEY) | 0) + DIR_DY[dir];
    if (grid_holds(lv.grid, x, y) && field[y * width + x] >= 0 && field[y * width + x] < steps) return y * TILE_KEY + x;
  }
  return -1;
}

// The tile of the way down the walking distance `field` from tile `from` that lies nearest the camp, within CAMP_RING of it and fit for
// a print, by `fits` (the nearest first on a tie, from the start); -1 for none.
export function way_nearest(lv, camp, field, from, fits) {
  let best = -1;
  let gap = CAMP_RING + 1;
  let at = from;
  for (let steps = field[((from / TILE_KEY) | 0) * lv.grid.width + (from % TILE_KEY)]; at >= 0 && steps >= 0; steps--) {
    const tile_x = at % TILE_KEY;
    const tile_y = (at / TILE_KEY) | 0;
    const near = cheb(tile_x, tile_y, camp.at_x, camp.at_y);
    if (near < gap && fits(lv, tile_x, tile_y) === 1) { gap = near; best = at; }
    at = way_next(lv, field, at, steps);
  }
  return best;
}
