// Where a creature stands, in the words of the lines that tell of one he cannot see (the reference's whereWord, logic/creatures.mjs
// :16-24). A pure read of the level: the first of the overhang, a tree, a bush, a hole and water that lies near it, else the side of the
// explorer it is on. The reference also has a nest; the baked places have none.
// The overhang is read from the shelter mask: the reference's rule is the rectangle round its piece, which is the mask's row of three
// tiles grown by one tile on every side.
import { T_TRUNK, T_WATER, T_DEEP, FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  WHERE_OVERHANG, WHERE_TREE, WHERE_BUSH, WHERE_HOLE, WHERE_WATER, WHERE_SIDE, WHERE_NEAR_TREE, WHERE_NEAR_FEAT, WHERE_NEAR_WATER,
  WHERE_FAR_SIDE,
} from '../data/where.mjs';
import { cheb } from './cheb.mjs';

// Does a tile `wanted` says yes to lie within `reach` tiles of (x, y)?
function tile_near(lv, x, y, reach, wanted) {
  const grid = lv.grid;
  for (let ty = Math.max(0, y - reach); ty <= Math.min(grid.height - 1, y + reach); ty++) {
    for (let tx = Math.max(0, x - reach); tx <= Math.min(grid.width - 1, x + reach); tx++) {
      if (wanted(grid, ty * grid.width + tx) === 1) return 1;
    }
  }
  return 0;
}

const is_shelter = (grid, at) => (grid.shelter[at] !== 0 ? 1 : 0);
const is_trunk = (grid, at) => (grid.tiles[at] === T_TRUNK ? 1 : 0);
const is_water = (grid, at) => (grid.tiles[at] === T_WATER || grid.tiles[at] === T_DEEP ? 1 : 0);

function feat_near(lv, x, y, kind) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] === kind && cheb(x, y, lv.feat_x[feature], lv.feat_y[feature]) <= WHERE_NEAR_FEAT) return 1;
  }
  return 0;
}

// The word of (x, y): a WHERE_ number. (from_x, from_y) is where he stands, for the side.
export function where_of(lv, x, y, from_x, from_y) {
  if (lv.ground !== GROUND_CAVE && tile_near(lv, x, y, 1, is_shelter) === 1) return WHERE_OVERHANG;
  if (tile_near(lv, x, y, WHERE_NEAR_TREE, is_trunk) === 1) return WHERE_TREE;
  if (feat_near(lv, x, y, FEAT_BUSH) === 1) return WHERE_BUSH;
  if (feat_near(lv, x, y, FEAT_HOLE) === 1) return WHERE_HOLE;
  if (tile_near(lv, x, y, WHERE_NEAR_WATER, is_water) === 1) return WHERE_WATER;
  const dx = x - from_x;
  const dy = y - from_y;
  const north_south = dy < -WHERE_FAR_SIDE ? 1 : dy > WHERE_FAR_SIDE ? 2 : 0;
  const east_west = dx > WHERE_FAR_SIDE ? 1 : dx < -WHERE_FAR_SIDE ? 2 : 0;
  return WHERE_SIDE + north_south * 3 + east_west;
}
