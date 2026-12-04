// The realm's map as rules: which cells the map shows, how far the Probe reaches, and the step from cell to cell on the reach view. The
// reference's revealAround and sweep (what a set-out and a step lift), inRange, and mapStep. Writes only through state/; reads the realm
// and the world of state/.
import { MAP_W, MAP_H, MAP_CELLS } from '../data/expedition.mjs';
import { EV_MAP_STEP, EV_REFUSED, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP } from '../data/codes.mjs';
import { WHY_LINE, WHY_BLOCKED } from '../data/walk.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_set_facing, game_set_last_dir, game_set_cell,
  game_map_been, game_set_cursor,
} from '../state/game.mjs';
import { tracks_show } from './tracks.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { day_spend } from './day.mjs';
import { strike_tick_map, strike_roll } from './strike.mjs';
import { dark_check } from './dark.mjs';
import { edge_side_open } from './edge.mjs';
import { realm_neighbour, realm_cheb, realm_start_index, realm_revealed_start } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { weather_in_bank } from '../state/weather.mjs';

// The map shows the cells within r of `cell`, as a square. Returns how many were new.
export function map_reveal_square(game, cell, radius) {
  const cx = cell % MAP_W;
  const cy = (cell / MAP_W) | 0;
  let fresh = 0;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) fresh += tracks_show(game, y * MAP_W + x);
    }
  }
  return fresh;
}

// A step shows the cell it ends on, and lifts the 5 x 5 square round it unless the cell is in the fog bank (the reference's sweep). The
// callers have spent the action's light first, so the bank has drifted.
export function map_sweep(game, cell) {
  if (weather_in_bank(game.weather, game.acts, cell) !== 0) { tracks_show(game, cell); return; }
  map_reveal_square(game, cell, 2);
}

// Is the cell within the Probe's range of the cell he set out from?
export function map_in_range(game, cell) {
  return realm_cheb(cell, game.start_cell) <= game.range ? 1 : 0;
}

// A revealed place a walk can start in that a first start does not list: the start map offers these after the list, by cell number.
function is_extra_start(game, realm, cell) {
  return realm_start_index(realm, cell) < 0 && realm_revealed_start(realm, game.rev, cell) === 1;
}

// How many places the start map offers: the first start's list and every revealed place after it.
export function map_start_count(game, realm) {
  let count = realm.start_n;
  for (let cell = 0; cell < MAP_CELLS; cell++) count += is_extra_start(game, realm, cell) ? 1 : 0;
  return count;
}

// The cell of the start map's n-th place; the cursor's own place when it is not one the map offers any more.
function start_nth(game, realm, nth) {
  if (nth < realm.start_n) return realm.start_cell[nth];
  let left = nth - realm.start_n;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (is_extra_start(game, realm, cell) && left-- === 0) return cell;
  }
  return game.cursor;
}

// Where the cursor's cell stands among the places the map offers, -1 when it is not one of them.
function start_position(game, realm) {
  const listed = realm_start_index(realm, game.cursor);
  if (listed >= 0 || !is_extra_start(game, realm, game.cursor)) return listed;
  let before = 0;
  for (let cell = 0; cell < game.cursor; cell++) before += is_extra_start(game, realm, cell) ? 1 : 0;
  return realm.start_n + before;
}

// The start map's cursor rests on the places a first start offers, then on every place the map shows that a walk can start in; right and
// down go to the next, left and up to the one before.
export function map_cursor_move(game, realm, dir) {
  const count = map_start_count(game, realm);
  const step = dir === 1 || dir === 3 ? 1 : -1;   // down and right
  game_set_cursor(game, start_nth(game, realm, (start_position(game, realm) + step + count) % count));
}

// A step the map refuses with the cell he aimed at shown: the words say why and the pawn jitters.
function map_refuse(game, to, message, why, dir) {
  tracks_show(game, to);
  game_set_msg(game, message, 0, 0);
  game_emit(game, EV_REFUSED, why, dir);
}

// One arrow on the reach view: from cell to cell. A step off the land, past the Probe's reach, onto land the game does not hold, or across
// a side that does not open is refused (the pawn jitters: EV_REFUSED as in a place, the reason from data/walk.mjs, the last three with
// their words); a step that goes costs the map step's light, lifts the square round the new cell and marks it been.
export function map_step(game, world, dir) {
  const realm = world.realm;
  game_events_clear(game);
  game_msg_clear(game);
  game_count_press(game);
  game_set_facing(game, dir);
  const to = realm_neighbour(realm, game.cell, dir);
  if (to < 0) { game_emit(game, EV_REFUSED, WHY_BLOCKED, dir); return; }
  if (!map_in_range(game, to)) { game_set_msg(game, MSG_RANGE, 0, 0); game_emit(game, EV_REFUSED, WHY_LINE, dir); return; }
  const slot = world_slot(world, to);
  if (slot < 0) { map_refuse(game, to, MSG_NOT_ABOARD, WHY_BLOCKED, dir); return; }
  const here = world_slot(world, game.cell);
  if (here < 0 || !edge_side_open(world.lv[here], world.lv[slot], dir)) {
    map_refuse(game, to, MSG_CROSS_STEEP, WHY_LINE, dir);
    return;
  }
  const from = game.cell;
  game_set_last_dir(game, dir);
  game_set_cell(game, to, slot);   // the place he stands on at the map is the one the turn of a night reaches
  game_map_been(game, to);
  day_spend(game, world.lv[here], COST_MAP_STEP, 1);
  strike_tick_map(game);
  map_sweep(game, to);
  strike_roll(game, 0);
  dark_check(game, world.lv[slot], 1);   // the last plate lost on this step: the Probe goes dark where he now stands
  game_emit(game, EV_MAP_STEP, from, to);
}
