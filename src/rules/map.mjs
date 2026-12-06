// The realm's map as rules: which cells the map shows, how far the Probe reaches, and the step from cell to cell on the reach view. The
// reference's revealAround and sweep (what a set-out and a step lift), inRange, and mapStep. Writes only through state/; reads the
// realm and the world of state/.
import { MAP_W, MAP_H, MAP_CELLS } from '../data/expedition.mjs';
import { EV_MAP_STEP, EV_REFUSED, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP } from '../data/codes.mjs';
import { WHY_LINE, WHY_BLOCKED, DIR_DX, DIR_DY } from '../data/walk.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_set_facing, game_set_last_dir, game_set_cell,
  game_map_been, game_set_cursor,
} from '../state/game.mjs';
import { tracks_show } from './tracks.mjs';
import { target_arrive } from './target.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { day_spend } from './day.mjs';
import { strike_tick_map, strike_roll } from './strike.mjs';
import { dark_check } from './dark.mjs';
import { edge_side_open } from '../state/edge.mjs';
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

// A place the start map offers: one a first start lists, or a revealed place a walk can start in.
function is_offered(game, realm, cell) {
  return realm_start_index(realm, cell) >= 0 || realm_revealed_start(realm, game.rev, cell) === 1;
}

// The squared distance from `from` to `to` when `to` lies in the 90-degree cone the arrow points into (sideways no further
// than the way along), else -1.
function cone_dist2(from, to, dir) {
  const dx = (to % MAP_W) - (from % MAP_W);
  const dy = ((to / MAP_W) | 0) - ((from / MAP_W) | 0);
  const along = dx * DIR_DX[dir] + dy * DIR_DY[dir];
  const across = dx * DIR_DY[dir] + dy * DIR_DX[dir];
  return along > 0 && Math.abs(across) <= along ? dx * dx + dy * dy : -1;
}

// The start map's cursor goes to the nearest place the map offers that lies in the arrow's direction; when two are as near, the lower cell
// number; when none lies that way the cursor stays.
export function map_cursor_move(game, realm, dir) {
  let best = game.cursor;
  let best_gap = Infinity;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const gap = cone_dist2(game.cursor, cell, dir);
    if (gap >= 0 && gap < best_gap && is_offered(game, realm, cell)) { best = cell; best_gap = gap; }
  }
  game_set_cursor(game, best);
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
  target_arrive(game);
  day_spend(game, world.lv[here], COST_MAP_STEP, 1);
  strike_tick_map(game);
  map_sweep(game, to);
  strike_roll(game, 0);
  dark_check(game, world.lv[slot], 1);   // the last plate lost on this step: the Probe goes dark where he now stands
  game_emit(game, EV_MAP_STEP, from, to);
}
