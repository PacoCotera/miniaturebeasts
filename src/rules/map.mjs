// The realm's map as rules: which cells the map shows, how far the Probe reaches, and the step from cell to cell on the reach view. The
// reference's revealAround and sweep (what a set-out and a step lift), inRange, and mapStep. Writes only through state/; reads the
// realm and the world of state/.
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { EV_MAP_STEP, EV_REFUSED, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP } from '../data/codes.mjs';
import { WHY_LINE, WHY_BLOCKED, DIR_DX, DIR_DY } from '../data/walk.mjs';
import {
  game_set_msg, game_emit, game_set_facing, game_set_last_dir, game_set_cell, game_map_been, game_set_cursor, game_press_start,
  game_cross_ask,
} from '../state/game.mjs';
import { sweep_show } from './sweep.mjs';
import { target_arrive } from './target.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { day_spend } from './day.mjs';
import { strike_tick_map, strike_roll } from './strike.mjs';
import { dark_check } from './dark.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { realm_neighbour, realm_cell_across, realm_cell_by, realm_cheb, realm_start_index, realm_revealed_start } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { weather_in_bank } from '../state/weather.mjs';

// The map shows the cells within r of `cell`, as a square. Returns how many were new.
export function map_reveal_square(game, cell, radius) {
  let fresh = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const shown = realm_cell_by(cell, dx, dy);
      if (shown >= 0) fresh += sweep_show(game, shown);
    }
  }
  return fresh;
}

// A step shows the cell it ends on, and lifts the 5 x 5 square round it unless the cell is in the fog bank (the reference's sweep). The
// callers have spent the action's light first, so the bank has drifted.
export function map_sweep(game, cell) {
  if (weather_in_bank(game.weather, game.acts, cell) !== 0) { sweep_show(game, cell); return; }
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
  sweep_show(game, to);
  game_set_msg(game, message, 0, 0);
  game_emit(game, EV_REFUSED, why, dir);
}

// One arrow on the reach view: from cell to cell. A step off the land, past the Probe's reach, onto land the game does not hold, or across
// a side that does not open is refused (the pawn jitters: EV_REFUSED as in a place, the reason from data/walk.mjs, the last three with
// their words); a step that goes costs the map step's light, lifts the square round the new cell and marks it been.
export function map_step(game, world, dir) {
  game_press_start(game);
  game_set_facing(game, dir);
  let to = realm_neighbour(game.cell, dir);
  let there = world;
  if (to < 0) {   // off the map: the land in hand beyond it, if any
    there = world.beside[dir];
    if (there === null) { game_emit(game, EV_REFUSED, WHY_BLOCKED, dir); return; }
    to = realm_cell_across(game.cell, dir);
  } else if (!map_in_range(game, to)) { game_set_msg(game, MSG_RANGE, 0, 0); game_emit(game, EV_REFUSED, WHY_LINE, dir); return; }
  const slot = world_slot(there, to);
  if (slot < 0) { map_refuse(game, to, MSG_NOT_ABOARD, WHY_BLOCKED, dir); return; }
  const here = world_slot(world, game.cell);
  if (here < 0 || !edge_side_open(world.lv[here], there.lv[slot], dir)) {
    if (there === world) map_refuse(game, to, MSG_CROSS_STEEP, WHY_LINE, dir);
    else { game_set_msg(game, MSG_CROSS_STEEP, 0, 0); game_emit(game, EV_REFUSED, WHY_LINE, dir); }
    return;
  }
  const from = game.cell;
  game_set_last_dir(game, dir);
  if (there !== world) { game_cross_ask(game, there.slot, to, -1, dir, -1, from); return; }   // main changes the land (main-cross.mjs)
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

// The land beyond has been brought in (main-cross.mjs, then expedition_cross_finish): the reach step ends where it began, in the world he
// steps into.
export function map_cross_finish(game, world, from, to, dir) {
  const slot = world_slot(world, to);
  game_set_cell(game, to, slot);
  game_map_been(game, to);
  target_arrive(game);
  day_spend(game, world.lv[slot], COST_MAP_STEP, 1);
  strike_tick_map(game);
  map_sweep(game, to);
  strike_roll(game, 0);
  dark_check(game, world.lv[slot], 1);
  game_emit(game, EV_MAP_STEP, from, to);
}
