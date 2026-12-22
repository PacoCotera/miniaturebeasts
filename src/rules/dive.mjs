// A diver's flight into a hole and its hide there (the reference's hideOrFlee, nearestHole, the `dive` branch of creatureTick and the
// countdown that opens creatureTick, index.html f901589 :3606-3609, :3724-3729, :3665-3669, logic/creatures.mjs :6-10). A kind with
// SPF_DIVES that is startled outside a cave goes into the nearest hole piece (FEAT_HOLE) within DIVE_RANGE tiles that no creature is
// hiding in, two tiles an action; in it, it hides for HIDE_T actions (HIDE_T_RAIN in rain) and comes out on a free tile beside the hole.
// The hole it goes for is kept as a tile (y * TILE_KEY + x) in cr_fid, as a creature going for fruit keeps the fruit's id there: a
// creature does one or the other. Writes only through state/ (game_cr_*).
import {
  TILE_KEY, NO_HOLE, ST_FLEE, ST_IDLE, ST_DIVE, ST_HIDDEN, NO_FLIGHT, DIVE_RANGE, DIVE_PACE, HIDE_T, HIDE_T_RAIN, DIG_HIDE_T,
  DIG_HIDE_T_RAIN, DIG_STAY_NEAR,
} from '../data/creatures.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { DUG_HOLE } from '../data/dug.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_state, game_cr_fid, game_cr_flight, game_cr_slide, game_cr_hide, game_cr_wet } from '../state/creature-turn.mjs';
import { cr_manhattan, cr_step_toward } from './cr-step.mjs';
import { cheb } from './cheb.mjs';
import { digs, dig_hole } from './dig.mjs';
import { free_around } from './stand.mjs';
import { sites_rim_refuses } from './sites.mjs';

// Is a creature hiding on tile (x, y)?
function hole_held(place, x, y) {
  for (let other = 0; other < place.cr_n; other++) {
    if (place.cr_hide[other] !== 0 && place.cr_x[other] === x && place.cr_y[other] === y) return 1;
  }
  return 0;
}

// The tile (y * TILE_KEY + x) of piece `at` of the place's list when it is a hole, else NO_HOLE.
function piece_hole(level, at) {
  return level.feat_kind[at] === FEAT_HOLE ? level.feat_y[at] * TILE_KEY + level.feat_x[at] : NO_HOLE;
}

// The tile of the hole of the place that entry `own` of what a Rupar left (g.dug) is, else NO_HOLE.
function left_hole(game, own) {
  const dug = game.dug;
  return dug.kind[own] === DUG_HOLE && dug.cell[own] === game.cell ? dug.y[own] * TILE_KEY + dug.x[own] : NO_HOLE;
}

// Hole `at` of the place's pieces and then of what a Rupar left, as a tile, or NO_HOLE.
const hole_tile = (game, level, at) => (at < level.feat_n ? piece_hole(level, at) : left_hole(game, at - level.feat_n));

// The nearest free hole to creature i within `range` tiles walking distance, as a tile (y * TILE_KEY + x), or NO_HOLE; of two as near
// the first wins: the place's own holes, then the ones a Rupar left.
export function hole_nearest(game, level, i, range) {
  const place = game_here(game);
  let best = NO_HOLE;
  let best_dist = range + 1;
  for (let at = 0; at < level.feat_n + game.dug.count; at++) {
    const tile = hole_tile(game, level, at);
    if (tile === NO_HOLE) continue;
    const x = tile % TILE_KEY;
    const y = (tile / TILE_KEY) | 0;
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], x, y);
    if (dist < best_dist && hole_held(place, x, y) === 0) {
      best_dist = dist;
      best = tile;
    }
  }
  return best;
}

// Where creature i stands, as a tile (y * TILE_KEY + x).
const here_tile = (game, i) => game_here(game).cr_y[i] * TILE_KEY + game_here(game).cr_x[i];

// The actions creature i hides in a hole: a digger's own numbers, in rain the rain's.
function hide_time(game, i, raining) {
  if (digs(game, i) === 1) return raining === 1 ? DIG_HIDE_T_RAIN : DIG_HIDE_T;
  return raining === 1 ? HIDE_T_RAIN : HIDE_T;
}

// It goes for `hole` (a tile): it keeps its timer and its tiles of flight, as the reference's dive does.
function dive_into(game, i, hole) {
  game_cr_state(game, i, ST_DIVE, game_here(game).cr_t[i]);
  game_cr_fid(game, i, hole);
}

// A diver startled outside a cave dives into the nearest free hole, a digger into her own where she stands when none is near. Returns 1
// when it dives; 0 when it is in a cave or no hole is free or can be made, and it runs as any kind does.
export function dive_start(game, level, i) {
  if (level.ground === GROUND_CAVE) return 0;
  let hole = hole_nearest(game, level, i, DIVE_RANGE);
  if (hole === NO_HOLE && dig_hole(game, level, i) === 1) hole = here_tile(game, i);
  if (hole === NO_HOLE) return 0;
  dive_into(game, i, hole);
  return 1;
}

// The rain begins on a digger in the open: she goes down where she stands and stays under while it rains (hide_tick). Returns 1 if so.
export function dive_rain(game, level, i) {
  if (dig_hole(game, level, i) === 0) return 0;
  dive_into(game, i, here_tile(game, i));
  return 1;
}

// It runs two actions with no distance of its row (the reference's dive with no hole, or a rim line between it and the hole).
function dive_runs(game, i) {
  game_cr_state(game, i, ST_FLEE, 2);
  game_cr_flight(game, i, NO_FLIGHT);
}

// One action of a diving creature: beside its hole it goes in and hides; further off it walks toward it, two tiles, as the reference's
// stepToward does. That has no stop beside the hole, so a second step with no nearer tile sidesteps away again: a diver that starts an
// action an even number of tiles from the hole ends it two tiles off and keeps circling it (the reference does the same). With a rim
// line between it and the hole, or a hole a save did not keep, it runs instead.
export function dive_act(game, level, i, raining) {
  const place = game_here(game);
  const hole = place.cr_fid[i];
  if (hole === NO_HOLE) {
    dive_runs(game, i);
    return;
  }
  const hx = hole % TILE_KEY;
  const hy = (hole / TILE_KEY) | 0;
  const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], hx, hy);
  if (dist > 1) {
    for (let k = 0; k < DIVE_PACE; k++) if (cr_step_toward(game, level, i, hole, k) === 0) break;
  } else if (sites_rim_refuses(level, place.cr_x[i], place.cr_y[i], hx, hy) === 0) {
    game_cr_slide(game, i, hx, hy, 0);
    game_cr_hide(game, i, hide_time(game, i, raining));
    game_cr_state(game, i, ST_HIDDEN, place.cr_t[i]);
  } else {
    dive_runs(game, i);
  }
}

// A hiding creature counts its hide down and does nothing else (in rain it stays at least one more action); when it is out of time it
// comes out on a free tile beside the hole, dry, or waits one more action if there is none. Returns 1 while it hides (that action is
// all it does), 0 for a creature that does not.
export function hide_tick(game, level, i, raining) {
  const place = game_here(game);
  if (place.cr_hide[i] === 0) return 0;
  let left = place.cr_hide[i] - 1;
  if (raining === 1 && left === 0) left = 1;
  const by = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= DIG_STAY_NEAR;
  if (left === 0 && digs(game, i) === 1 && by) left = 1;   // a digger does not come up while he stands by her hole
  if (left === 0) {
    const free = free_around(game, level, place.cr_x[i], place.cr_y[i]);
    if (free < 0) {
      left = 1;
    } else {
      game_cr_slide(game, i, free % TILE_KEY, (free / TILE_KEY) | 0, 0);
      game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
      game_cr_wet(game, i, 0);
    }
  }
  game_cr_hide(game, i, left);
  return 1;
}
