// The Wickle's three places (data/round.mjs PLACE_GRASS, PLACE_GRASS_CUP, PLACE_GRASS_EDGE), drawn as the Peplos's are from the realm's
// seed, her id and the place's own plants and cups, so nothing is saved: her grass (a tile with one of the tall 19 px clumps by her own
// draw; else a tile of long grass, a tuft or reeds; else a flower of the place), her cup (the dew cup nearest her grass, else her grass:
// she drinks the dew there) and her edge (a clear tile beside her grass, else her grass). Each is written into `out` as a one-site list
// (out.x[0], out.y[0]), the form haunts_stand takes. Reads the level; writes only `out`.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { PLANT_FLOWERS } from '../data/beat.mjs';
import { PLACE_GRASS, PLACE_GRASS_CUP, PLACE_CUP_REACH } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { plant_class } from './beat-target.mjs';
import { feature_nearest } from './feat-near.mjs';
import { tall_grass_at, decal_tile, decal_is_clump, grass_each } from '../state/sites.mjs';
import { stand_ground } from './stand.mjs';

const LOOKS = 3;   // the three kinds of grass she draws from, in order: the tall clumps, long grass or reeds, flowers

// Calls take(x, y) for each decal of the look (0 tall clumps, 2 flowers) and returns nothing.
function decals_each(grid, look, take) {
  for (let decal = 0; decal < grid.decal_n; decal++) {
    const tile = decal_tile(grid, decal);
    const here = look === 0 ? decal_is_clump(grid, decal) : Number(plant_class(grid.decal_kind[decal]) === PLANT_FLOWERS);
    if (tile >= 0 && here === 1) take(tile % grid.width, (tile / grid.width) | 0);
  }
}

// How many tiles of look `look` there are (0 tall clumps, 1 grass, tufts, reeds, 2 flowers); the `pick`th (-1: none) lands in `out`.
function grass_nth(level, look, pick, out) {
  let seen = 0;
  const take = (x, y) => {
    if (seen++ === pick) { out.x[0] = x; out.y[0] = y; }
  };
  if (look === 1) grass_each(level, take);
  else decals_each(level.grid, look, take);
  return seen;
}

// Her grass into `out`: the first look of the three that the place has, one tile of it by her own draw; 0 when the place has none.
function grass_place(level, id, out) {
  for (let look = 0; look < LOOKS; look++) {
    const count = grass_nth(level, look, -1, out);
    if (count === 0) continue;
    grass_nth(level, look, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_GRASS), count), out);
    return 1;
  }
  return 0;
}

// The tile beside (x, y) in the `dir`th of the eight ways (the four ways, then the corners) as x then y.
function beside(x, y, dir) {
  return [x + (dir < 4 ? DIR_DX[dir] : (dir & 1 ? 1 : -1)), y + (dir < 4 ? DIR_DY[dir] : (dir & 2 ? 1 : -1))];
}

// Her edge: the first of the eight tiles round her grass, in the place and open ground that is not tall grass, taken from a start her
// own draw picks; her grass when there is none. `out` holds her grass and takes the edge.
function edge_place(level, id, out) {
  const first = dice_draw_isii(level.cw.seed, 'edge', id, 0) % 8;
  for (let k = 0; k < 8; k++) {
    const [x, y] = beside(out.x[0], out.y[0], (first + k) % 8);
    if (stand_ground(level, x, y) === 0 || tall_grass_at(level, x, y) === 1) continue;
    out.x[0] = x;
    out.y[0] = y;
    return;
  }
}

// The place Wickle `id` keeps for `which` (PLACE_GRASS, PLACE_GRASS_CUP or PLACE_GRASS_EDGE) into `out`; 0 when the place has nothing to
// draw her grass from, and then she has no day.
export function sites_wickle_place(level, id, which, out) {
  if (grass_place(level, id, out) === 0) return 0;
  if (which === PLACE_GRASS_CUP) feature_nearest(level, FEAT_CUP, out, PLACE_CUP_REACH, out);
  else if (which !== PLACE_GRASS) edge_place(level, id, out);
  return 1;
}
