// A diver's flight into a hole and its hide there (the reference's hideOrFlee, nearestHole, the `dive` branch of creatureTick and the
// countdown that opens creatureTick, index.html f901589 :3606-3609, :3724-3729, :3665-3669, logic/creatures.mjs :6-10). A kind with
// SPF_DIVES that is startled outside a cave goes into the nearest hole piece (FEAT_HOLE) within DIVE_RANGE tiles that no creature is
// hiding in, two tiles an action; in it, it hides for HIDE_T actions (HIDE_T_RAIN in rain) and comes out on a free tile beside the hole.
// The hole it goes for is kept as a tile (y * TILE_KEY + x) in cr_fid, as a creature going for fruit keeps the fruit's id there: a
// creature does one or the other. Writes only through state/ (game_cr_*).
import {
  TILE_KEY, NO_HOLE, ST_FLEE, ST_IDLE, ST_DIVE, ST_HIDDEN, NO_FLIGHT, DIVE_RANGE, DIVE_PACE, HIDE_T, HIDE_T_RAIN,
} from '../data/creatures.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_HOLE } from '../data/pieces.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_state, game_cr_fid, game_cr_flight, game_cr_slide, game_cr_hide, game_cr_wet } from '../state/creature-turn.mjs';
import { cr_manhattan, cr_step_toward } from './cr-step.mjs';
import { free_around } from './stand.mjs';
import { sites_rim_refuses } from './sites.mjs';

// Is a creature hiding on tile (x, y)?
function hole_held(place, x, y) {
  for (let other = 0; other < place.cr_n; other++) {
    if (place.cr_hide[other] !== 0 && place.cr_x[other] === x && place.cr_y[other] === y) return 1;
  }
  return 0;
}

// The nearest free hole to creature i within `range` tiles walking distance, as a tile (y * TILE_KEY + x), or NO_HOLE; of two as near
// the first in the place's list wins.
export function hole_nearest(game, level, i, range) {
  const place = game_here(game);
  let best = NO_HOLE;
  let best_dist = range + 1;
  for (let feature = 0; feature < level.feat_n; feature++) {
    if (level.feat_kind[feature] !== FEAT_HOLE) continue;
    const x = level.feat_x[feature];
    const y = level.feat_y[feature];
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], x, y);
    if (dist < best_dist && hole_held(place, x, y) === 0) {
      best_dist = dist;
      best = y * TILE_KEY + x;
    }
  }
  return best;
}

// A diver startled outside a cave dives into the nearest free hole. Returns 1 when it dives; 0 when it is in a cave or no hole is free,
// and it runs as any kind does. It keeps its timer and its tiles of flight, as the reference's dive does.
export function dive_start(game, level, i) {
  if (level.ground === GROUND_CAVE) return 0;
  const hole = hole_nearest(game, level, i, DIVE_RANGE);
  if (hole === NO_HOLE) return 0;
  game_cr_state(game, i, ST_DIVE, game_here(game).cr_t[i]);
  game_cr_fid(game, i, hole);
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
    game_cr_hide(game, i, raining === 1 ? HIDE_T_RAIN : HIDE_T);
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
