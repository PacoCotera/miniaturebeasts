// The Peplos's three places (data/round.mjs PLACE_FLOWERS, PLACE_DEW, PLACE_ROOST), drawn as the Tuikis's are from the realm's seed, her
// id and the place's own plants and cups, so nothing is saved: her flowers (a flower of the place by her own draw, else any plant),
// her cup (the dew cup nearest her flowers, else her flowers: dew sits in a leaf there) and her roost (her flowers). Each is
// written into `out` as a one-site list (out.x[0], out.y[0]), the form haunts_stand takes. Where the place has no plant, her flowers are an open tile. Reads the level; writes only `out`.
import { TILE, APRON } from '../data/walk.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { PLANT_FLOWERS } from '../data/beat.mjs';
import { PLACE_FLOWERS, PLACE_DEW, PLACE_CUP_REACH } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { plant_class } from './beat-target.mjs';
import { feature_nearest } from './feat-near.mjs';
import { stand_ground } from './stand.mjs';

// The tile of the decal when it lies in the place (its foot, as the plants are read), else -1 (the row times the width, plus the column).
function decal_tile(grid, decal) {
  const x = Math.floor(grid.decal_x[decal] / TILE) - APRON;
  const y = Math.floor(grid.decal_y[decal] / TILE) - APRON;
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height ? y * grid.width + x : -1;
}

// How many decals are plants of the class `only` (PLANT_FLOWERS) or of any class (-1); the `pick`th one lands its tile in `out`.
function plants_nth(grid, only, pick, out) {
  let seen = 0;
  for (let decal = 0; decal < grid.decal_n; decal++) {
    const class_of = plant_class(grid.decal_kind[decal]);
    const tile = decal_tile(grid, decal);
    if (class_of < 0 || tile < 0 || (only >= 0 && class_of !== only)) continue;
    if (seen++ === pick) { out.x[0] = tile % grid.width; out.y[0] = (tile / grid.width) | 0; }
  }
  return seen;
}

// How many tiles she can stand on and walk to; the `pick`th one lands in `out`.
function open_nth(level, pick, out) {
  const grid = level.grid;
  let seen = 0;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if (stand_ground(level, x, y) === 0 || grid.reach[y * grid.width + x] === 0) continue;
      if (seen++ === pick) { out.x[0] = x; out.y[0] = y; }
    }
  }
  return seen;
}

// Her flowers into `out`: a flower of the place by her own draw, else any plant, else an open tile by her own draw; 0 when the place has
// no tile she can stand on and reach.
function flowers_place(level, id, out) {
  const grid = level.grid;
  const draw = dice_draw_isii(level.cw.seed, 'places', id, PLACE_FLOWERS);
  for (const only of [PLANT_FLOWERS, -1]) {
    const count = plants_nth(grid, only, -1, out);
    if (count === 0) continue;
    plants_nth(grid, only, dice_pick_index(draw, count), out);
    return 1;
  }
  const open = open_nth(level, -1, out);
  if (open === 0) return 0;
  open_nth(level, dice_pick_index(draw, open), out);
  return 1;
}

// The place Peplos `id` keeps for `which` (PLACE_FLOWERS, PLACE_DEW or PLACE_ROOST) into `out`; 0 when the place has no open tile, and
// then she has no day.
export function sites_peplos_place(level, id, which, out) {
  if (flowers_place(level, id, out) === 0) return 0;
  if (which === PLACE_DEW) feature_nearest(level, FEAT_CUP, out, PLACE_CUP_REACH, out);
  return 1;
}
