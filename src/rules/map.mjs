// The realm's map as rules: which cells the map shows, how far the Probe reaches, and the step from cell to cell on the reach view. The
// reference's revealAround and sweep (what a set-out and a step lift), inRange, and mapStep. Writes only through state/; reads the realm
// and the world of state/.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { EV_MAP_STEP, EV_REFUSED, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP } from '../data/codes.mjs';
import { WHY_LINE, WHY_BLOCKED } from '../data/walk.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_msg, game_emit, game_set_facing, game_set_last_dir, game_set_cell,
  game_map_reveal, game_map_been, game_set_cursor,
} from '../state/game.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { day_spend } from './day.mjs';
import { strike_tick_map, strike_roll } from './strike.mjs';
import { dark_check } from './dark.mjs';
import { edge_side_open } from './edge.mjs';
import { realm_neighbour, realm_cheb, realm_start_index } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { weather_in_bank } from '../state/weather.mjs';

// The map shows the cells within r of `cell`, as a square. Returns how many were new.
export function map_reveal_square(g, cell, r) {
  const cx = cell % MAP_W;
  const cy = (cell / MAP_W) | 0;
  let fresh = 0;
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) fresh += game_map_reveal(g, y * MAP_W + x);
    }
  }
  return fresh;
}

// A step shows the cell it ends on, and lifts the 5 x 5 square round it unless the cell is in the fog bank (the reference's sweep). The
// callers have spent the action's light first, so the bank has drifted.
export function map_sweep(g, cell) {
  if (weather_in_bank(g.weather, g.acts, cell) !== 0) { game_map_reveal(g, cell); return; }
  map_reveal_square(g, cell, 2);
}

// Is the cell within the Probe's range of the cell he set out from?
export function map_in_range(g, cell) {
  return realm_cheb(cell, g.start_cell) <= g.range ? 1 : 0;
}

// The start map's cursor: the places a first start offers are the only ones it rests on; right and down go to the next, left and up to
// the one before.
export function map_cursor_move(g, realm, dir) {
  const at = realm_start_index(realm, g.cursor);
  const step = dir === 1 || dir === 3 ? 1 : -1;   // down and right
  const to = (at + step + realm.start_n) % realm.start_n;
  game_set_cursor(g, realm.start_cell[to]);
}

// One arrow on the reach view: from cell to cell. A step off the land, past the Probe's reach, onto land the game does not hold, or across
// a side that does not open is refused (the pawn jitters: EV_REFUSED as in a place, the reason from data/walk.mjs, the last three with
// their words); a step that goes costs the map step's light, lifts the square round the new cell and marks it been.
export function map_step(g, w, dir) {
  const realm = w.realm;
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_facing(g, dir);
  const to = realm_neighbour(realm, g.cell, dir);
  if (to < 0) { game_emit(g, EV_REFUSED, WHY_BLOCKED, dir); return; }
  if (!map_in_range(g, to)) { game_set_msg(g, MSG_RANGE, 0, 0); game_emit(g, EV_REFUSED, WHY_LINE, dir); return; }
  const slot = world_slot(w, to);
  if (slot < 0) { game_map_reveal(g, to); game_set_msg(g, MSG_NOT_ABOARD, 0, 0); game_emit(g, EV_REFUSED, WHY_BLOCKED, dir); return; }
  const here = world_slot(w, g.cell);
  if (here < 0 || !edge_side_open(w.lv[here], w.lv[slot], dir)) {
    game_map_reveal(g, to);
    game_set_msg(g, MSG_CROSS_STEEP, 0, 0);
    game_emit(g, EV_REFUSED, WHY_LINE, dir);
    return;
  }
  const from = g.cell;
  game_set_last_dir(g, dir);
  game_set_cell(g, to, slot);   // the place he stands on at the map is the one the turn of a night reaches
  game_map_been(g, to);
  day_spend(g, w.lv[here], COST_MAP_STEP, 1);
  strike_tick_map(g);
  map_sweep(g, to);
  strike_roll(g, 0);
  dark_check(g, w.lv[slot], 1);   // the last plate lost on this step: the Probe goes dark where he now stands
  game_emit(g, EV_MAP_STEP, from, to);
}
