// The Peplos's three places (data/round.mjs PLACE_FLOWERS, PLACE_DEW, PLACE_ROOST), drawn as the Tuikis's are from the realm's seed, her
// id and the place's own plants and cups, so nothing is saved: her flowers (a flower of the place by her own draw, else any plant),
// her cup (the dew cup nearest her flowers, else her flowers: dew sits in a leaf there) and her roost (her flowers). Each is
// written into `out` as a one-site list (out.x[0], out.y[0]), the form haunts_stand takes. Reads the level; writes only `out`.
import { TILE, APRON } from '../data/walk.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { PLANT_FLOWERS } from '../data/beat.mjs';
import { PLACE_FLOWERS, PLACE_DEW, PLACE_CUP_REACH } from '../data/round.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { plant_class } from './beat-target.mjs';
import { cheb } from './cheb.mjs';
import { stand_hidden } from './stand.mjs';

// The tile of the decal when it lies in the place (its foot, as the plants are read), else -1 (the row times the width, plus the column).
function decal_tile(grid, decal) {
  const x = Math.floor(grid.decal_x[decal] / TILE) - APRON;
  const y = Math.floor(grid.decal_y[decal] / TILE) - APRON;
  return x >= 0 && y >= 0 && x < grid.width && y < grid.height ? y * grid.width + x : -1;
}

// How many decals are plants of the class `only` (PLANT_FLOWERS) or of any class (-1); the `pick`th one lands its tile in `out`.
function plants_nth(level, only, pick, out) {
  const grid = level.grid;
  let seen = 0;
  for (let decal = 0; decal < grid.decal_n; decal++) {
    const class_of = plant_class(grid.decal_kind[decal]);
    const tile = decal_tile(grid, decal);
    if (class_of < 0 || tile < 0 || (only >= 0 && class_of !== only)) continue;
    if (stand_hidden(level, tile % grid.width, (tile / grid.width) | 0) === 1) continue;   // under a crown or a prop: not counted
    if (seen++ === pick) { out.x[0] = tile % grid.width; out.y[0] = (tile / grid.width) | 0; }
  }
  return seen;
}

// Her flowers into `out`: a flower of the place by her own draw, else any plant; 0 when the place has no plant.
function flowers_place(level, id, out) {
  for (const only of [PLANT_FLOWERS, -1]) {
    const count = plants_nth(level, only, -1, out);
    if (count === 0) continue;
    plants_nth(level, only, dice_pick_index(dice_draw_isii(level.cw.seed, 'places', id, PLACE_FLOWERS), count), out);
    return 1;
  }
  return 0;
}

// Her cup: the dew cup nearest her flowers (`out`) within PLACE_CUP_REACH that no picture hides her at, into `out`; `out` stays as it was
// when none (the first of a tie, as the Tuikis's cup is drawn).
function cup_seen(level, out) {
  let best = PLACE_CUP_REACH + 1;
  let slot_at = -1;
  for (let slot = 0; slot < level.feat_n; slot++) {
    const dist = cheb(level.feat_x[slot], level.feat_y[slot], out.x[0], out.y[0]);
    if (level.feat_kind[slot] !== FEAT_CUP || dist >= best || stand_hidden(level, level.feat_x[slot], level.feat_y[slot]) === 1) continue;
    best = dist;
    slot_at = slot;
  }
  if (slot_at >= 0) { out.x[0] = level.feat_x[slot_at]; out.y[0] = level.feat_y[slot_at]; }
}

// The place Peplos `id` keeps for `which` (PLACE_FLOWERS, PLACE_DEW or PLACE_ROOST) into `out`; 0 when the place has nothing to draw
// one from, and then she has no day.
export function sites_peplos_place(level, id, which, out) {
  if (flowers_place(level, id, out) === 0) return 0;
  if (which === PLACE_DEW) cup_seen(level, out);
  return 1;
}
