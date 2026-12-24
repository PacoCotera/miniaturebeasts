// One step of a wild creature, shared by the rules that move it: its routine and its idle wander (rules/creatures.mjs), its flight and its
// approach (rules/flight.mjs, rules/notice.mjs). The tile it may stand on is the reference's canStand; the greedy step toward a tile is
// stepToward. Writes only through state/ (game_cr_move, game_cr_held).
import { HELD_GREEDY, TILE_KEY, ST_IDLE } from '../data/creatures.mjs';
import { HAB_NONE } from '../data/habit.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { dice_draw_isii, dice_draw_isiii, dice_draw_iiis, dice_pick_index } from './dice.mjs';
import { cheb } from './cheb.mjs';
import { grid_holds } from '../state/grid.mjs';
import { partner_on } from './partner.mjs';
import { sites_rim_refuses } from './sites.mjs';
import { stand_on, stand_ground, stand_sheltered, STAND_PIECE, STAND_SET, STAND_LOIKA, STAND_PAWN, STAND_FRUIT } from './stand.mjs';
import { game_cr_move, game_cr_held, game_cr_face } from '../state/creature-turn.mjs';


// The reference's canStand for a creature at place `self` (-1 for none yet): the tile is in the place, not blocked, no bush, stone, dew
// cup, strike mark or cave piece (a hole too), no creature, not the pawn's tile, not the partner's tile, and no rim line
// is crossed from where it is.
export function cr_can_stand(game, level, self, x, y) {
  const place = game_here(game);
  if (!stand_ground(level, x, y)) return 0;
  if (partner_on(game, x, y)) return 0;
  if (self >= 0 && sites_rim_refuses(level, place.cr_x[self], place.cr_y[self], x, y)) return 0;
  return stand_on(game, level, x, y, self) & (STAND_PIECE | STAND_SET | STAND_LOIKA | STAND_PAWN | STAND_FRUIT) ? 0 : 1;
}

export function cr_manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// The direction (0 up, 1 down, 2 left, 3 right) of the neighbour of creature i that is nearest the target tile (y * TILE_KEY + x) and that
// it can stand on, the directions tried from `first` round; -1 when none is nearer than where it stands.
function nearer_tile(game, level, i, target, first) {
  const place = game_here(game);
  const tx = target % TILE_KEY;
  const ty = (target / TILE_KEY) | 0;
  let best = -1;
  let best_dist = cr_manhattan(place.cr_x[i], place.cr_y[i], tx, ty);
  for (let k = 0; k < 4; k++) {
    const dir = (k + first) % 4;
    const x = place.cr_x[i] + DIR_DX[dir];
    const y = place.cr_y[i] + DIR_DY[dir];
    if (cr_manhattan(x, y, tx, ty) < best_dist && cr_can_stand(game, level, i, x, y)) {
      best_dist = cr_manhattan(x, y, tx, ty);
      best = dir;
    }
  }
  return best;
}

// The direction of the sidestep when no neighbour is nearer: the first, from `first` round, that is at most one tile further and that it
// can stand on, but not the tile it just left unless it has waited long enough; -1 when none is.
function side_tile(game, level, i, target, first) {
  const place = game_here(game);
  const tx = target % TILE_KEY;
  const ty = (target / TILE_KEY) | 0;
  const here = cr_manhattan(place.cr_x[i], place.cr_y[i], tx, ty);
  for (let k = 0; k < 4; k++) {
    const dir = (k + first) % 4;
    const x = place.cr_x[i] + DIR_DX[dir];
    const y = place.cr_y[i] + DIR_DY[dir];
    const back = place.cr_px[i] === x && place.cr_py[i] === y;   // the tile it left last
    const free = !back || place.cr_held[i] >= HELD_GREEDY;
    if (cr_manhattan(x, y, tx, ty) <= here + 1 && cr_can_stand(game, level, i, x, y) && free) return dir;
  }
  return -1;
}

// A greedy step toward the target tile (y * TILE_KEY + x; the reference's stepToward, its step number `k` within the action): the nearer
// neighbour, else a sidestep round what is in the way, never onto the tile just left until three waits have passed. Returns 1 when it
// stepped, 0 when it waited (the rest of the action's walk is over).
export function cr_step_toward(game, level, i, target, k) {
  const place = game_here(game);
  const first = dice_draw_isiii(level.cw.seed, 'st', place.cr_id[i], game.acts, k) % 4;
  let dir = nearer_tile(game, level, i, target, first);
  if (dir < 0) dir = side_tile(game, level, i, target, first);
  if (dir < 0) {
    game_cr_held(game, i, place.cr_held[i] + 1);
    return 0;
  }
  game_cr_move(game, i, place.cr_x[i] + DIR_DX[dir], place.cr_y[i] + DIR_DY[dir], DIR_DX[dir]);
  return 1;
}

// A step to the first of its four neighbours, from the one a draw picks, that it can stand on and that is inside
// the place's ring (the reference's stepRandom).
export function cr_step_random(game, level, i) {
  const place = game_here(game);
  const first = dice_draw_isii(level.cw.seed, 'wr', place.cr_id[i], game.acts) % 4;
  for (let k = 0; k < 4; k++) {
    const dir = (first + k) % 4;
    const x = place.cr_x[i] + DIR_DX[dir];
    const y = place.cr_y[i] + DIR_DY[dir];
    if (x >= 1 && y >= 1 && x < level.grid.width - 1 && y < level.grid.height - 1 && cr_can_stand(game, level, i, x, y)) {
      game_cr_move(game, i, x, y, DIR_DX[dir]);
      return;
    }
  }
}

// Is (x, y) a tile with a free tile between it and every other creature of kind `kind` (`self` apart, -1 for one not yet made): none of
// them stands on a tile beside it or is bound for one.
export function cr_apart(game, self, kind, x, y) {
  const place = game_here(game);
  for (let k = 0; k < place.cr_n; k++) {
    if (k === self || place.cr_sp[k] !== kind) continue;
    const bound = place.cr_go_part[k] >= 0 ? place.cr_go_tile[k] : -1;
    if (cheb(x, y, place.cr_x[k], place.cr_y[k]) <= 1) return 0;
    if (bound >= 0 && cheb(x, y, bound % TILE_KEY, (bound / TILE_KEY) | 0) <= 1) return 0;
  }
  return 1;
}

// Does a cup stand on a tile beside (x, y).
function cup_beside(level, x, y) {
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] === FEAT_CUP && cheb(x, y, level.feat_x[slot], level.feat_y[slot]) <= 1) return 1;
  }
  return 0;
}

// Does a bush (a feature tile) stand on a tile beside (x, y).
function bush_beside(level, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (grid_holds(level.grid, x + dx, y + dy) && level.feat_at[(y + dy) * level.grid.width + x + dx] !== 0) return 1;
    }
  }
  return 0;
}

// Where creature i has arrived and stands or lies, she faces her own way, fixed by her own number (a pure hash of the realm's seed and
// her id: the same after a reload, nothing saved, none of the game's dice drawn), not where a habit or his nearness last turned her.
// Beside a bush or a cup she keeps facing it.
export function cr_face_own(game, level, i) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_IDLE || place.cr_hab[i] !== HAB_NONE || place.cr_hide[i] !== 0) return;
  if (bush_beside(level, place.cr_x[i], place.cr_y[i]) + cup_beside(level, place.cr_x[i], place.cr_y[i]) > 0) return;
  const face = dice_pick_index(dice_draw_iiis(level.cw.seed, place.cr_id[i], 0, 'herdface'), 2) === 0 ? -1 : 1;
  if (place.cr_face[i] !== face) game_cr_face(game, i, face);
}

// Is the tile (y * TILE_KEY + x) under cover.
export function cr_tile_sheltered(level, tile) {
  return stand_sheltered(level, tile % TILE_KEY, (tile / TILE_KEY) | 0);
}
