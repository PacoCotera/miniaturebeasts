// A creature's flight (the reference's hideOrFlee and creatureTick's `flee` branch, index.html f901589 :3606-3609, :3585-3593, :3723): it
// runs its kind's own distance (data/species.mjs SP_FLEE, a run covers one tile more), two tiles an action at most, and then stops and
// watches. Each step goes to the neighbour that is further from him, by the larger of the two differences first and the walking distance
// second, and never leaves the view round him. Writes only through state/ (game_cr_*).
// A kind that dives (SPF_DIVES) goes into a hole near by when it can instead; a kind that digs (SPF_DIGS) digs its own (rules/dive.mjs).
import { NO_FLIGHT, ST_IDLE, ST_FLEE, ST_WATCH, WATCH_T, FLEE_PACE } from '../data/creatures.mjs';
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { SP_FLEE, SP_FLAGS, SPF_DIVES, SPF_DIGS, SP_AZKON, SP_UNTUVA, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_state, game_cr_flight, game_cr_slide, game_cr_face } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { cr_can_stand, cr_manhattan } from './cr-step.mjs';
import { dive_start, grass_start } from './dive.mjs';
import { drop_fright } from './drop.mjs';
import { sight_on_screen } from './sight.mjs';
import { stand_hidden } from './stand.mjs';
import { camera_shown_has } from './camera.mjs';

// The creature faces him.
export function face_him(game, i) {
  const place = game_here(game);
  if (place.cr_x[i] !== game.x) game_cr_face(game, i, Math.sign(game.x - place.cr_x[i]));
}

// An Untuva is never startled into a run: her step shows no "!" and her flight is to stand and watch (a napper is woken first).
export function unhurried(place, i) {
  return place.cr_sp[i] === SP_UNTUVA ? 1 : 0;
}

// The Azkon and the Untuva never run: where a flight would start they stay on their tile, facing him, and watch for the watch time.
const stands = (place, i) => (place.cr_sp[i] === SP_AZKON ? 1 : unhurried(place, i));

// Does a startled creature of kind `sp` go to tall grass (the Wickle) instead of running or diving.
export const grass_goes = (sp) => (sp === SP_WICKLE ? 1 : 0);

// A frightened Tuliko with a drop within two tiles goes down it (rules/drop.mjs) and walks on: she is idle again at its foot.
function hops_down(game, level, i) {
  const place = game_here(game);
  if (place.cr_sp[i] !== SP_TULIKO || drop_fright(game, level, i) === 0) return 0;
  game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  return 1;
}

// The creature dives if its kind does and a hole is free; else it runs: the row's distance, covered two tiles an action.
export function flight_start(game, level, i) {
  if (stands(game_here(game), i) === 1) {
    face_him(game, i);
    game_cr_state(game, i, ST_WATCH, WATCH_T);
    return;
  }
  if ((SP_FLAGS[game_here(game).cr_sp[i]] & (SPF_DIVES | SPF_DIGS)) !== 0 && dive_start(game, level, i) === 1) return;
  if (grass_goes(game_here(game).cr_sp[i]) === 1 && grass_start(game, level, i) === 1) return;   // the Wickle rocks off to tall grass
  if (hops_down(game, level, i) === 1) return;   // the Tuliko goes down a drop near her and walks on
  const run = SP_FLEE[game_here(game).cr_sp[i]] + 1;
  game_cr_state(game, i, ST_FLEE, Math.ceil(run / 2));
  game_cr_flight(game, i, run);
}

// How far from him: the larger difference counts ten times the walking distance, so a step that grows either is told apart.
function away_key(x, y, hx, hy) {
  return cheb(x, y, hx, hy) * 10 + cr_manhattan(x, y, hx, hy);
}

// One step to the neighbour further from him that it can stand on and that is still in his view; the first of four in the order up, down,
// left, right that is the furthest. Returns 0 when there is none.
function step_away(game, level, i) {
  const place = game_here(game);
  let best = away_key(place.cr_x[i], place.cr_y[i], game.x, game.y);
  let dir = -1;
  for (let k = 0; k < 4; k++) {
    const x = place.cr_x[i] + DIR_DX[k];
    const y = place.cr_y[i] + DIR_DY[k];
    if (Math.abs(x - game.x) > WINDOW_X || Math.abs(y - game.y) > WINDOW_Y) continue;
    const key = away_key(x, y, game.x, game.y);
    if (key > best && cr_can_stand(game, level, i, x, y)) { best = key; dir = k; }
  }
  if (dir < 0) return 0;
  game_cr_slide(game, i, place.cr_x[i] + DIR_DX[dir], place.cr_y[i] + DIR_DY[dir], DIR_DX[dir]);
  return 1;
}

// How many tiles this action runs: two at most, as many as it has left; a creature from an older save that has no count runs two while it
// has two actions to go, else one.
function tiles_this_action(place, i) {
  const left = place.cr_fl[i];
  if (left === NO_FLIGHT) return place.cr_t[i] >= 2 ? FLEE_PACE : 1;
  return Math.min(FLEE_PACE, left);
}

// One action of a creature that flees: up to two steps away from him; when its time is up it stops and watches.
export function flight_act(game, level, i) {
  const place = game_here(game);
  const tiles = tiles_this_action(place, i);
  for (let k = 0; k < tiles; k++) if (step_away(game, level, i) === 0) break;
  if (place.cr_fl[i] !== NO_FLIGHT) game_cr_flight(game, i, place.cr_fl[i] - tiles);
  if (place.cr_t[i] <= 1) game_cr_state(game, i, ST_WATCH, WATCH_T);
  else game_cr_state(game, i, ST_FLEE, place.cr_t[i] - 1);
}

// The offsets of a Peplos's own flutter at the last beat of her dew: two or three tiles from where she stands.
const FLUTTER_OFF_MIN = 2;
const FLUTTER_OFF_MAX = 3;
const FLUTTER_OFFSETS = [];
for (let dy = -FLUTTER_OFF_MAX; dy <= FLUTTER_OFF_MAX; dy++) {
  for (let dx = -FLUTTER_OFF_MAX; dx <= FLUTTER_OFF_MAX; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= FLUTTER_OFF_MIN) FLUTTER_OFFSETS.push([dx, dy]);
  }
}

// May her flutter off end on (x, y): a tile she can stand on, on his screen, no picture drawn over her there.
function flutter_lands(game, level, i, x, y) {
  const in_view = stand_hidden(level, x, y) === 0 && sight_on_screen(game, x, y) === 1 && camera_shown_has(game, x, y) === 1;
  return in_view && cr_can_stand(game, level, i, x, y) === 1 ? 1 : 0;
}

// A Peplos's flutter off at the last beat of her dew: her own flight of two or three tiles to a free tile of her place that is further from
// him, on his screen, on her flight pictures (the picture's rule, render/wild-motion.mjs). It is no flight from him: she keeps her state, it
// stirs no ease and she does not stop to watch; the habit's end puts her idle. No free tile: she stays and it is no fault.
export function flutter_off(game, level, i) {
  const place = game_here(game);
  const x0 = place.cr_x[i];
  const y0 = place.cr_y[i];
  let best = away_key(x0, y0, game.x, game.y);
  let to = null;
  for (const [dx, dy] of FLUTTER_OFFSETS) {
    const key = away_key(x0 + dx, y0 + dy, game.x, game.y);
    if (key > best && flutter_lands(game, level, i, x0 + dx, y0 + dy) === 1) { best = key; to = [dx, dy]; }
  }
  if (to !== null) game_cr_slide(game, i, x0 + to[0], y0 + to[1], Math.sign(to[0]));
}
