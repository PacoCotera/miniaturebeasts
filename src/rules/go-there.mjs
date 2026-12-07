// "Go there" (docs/map.md): on the reach view, with the target in a place he has been in and joined to his by places he has been in,
// he crosses the way one crossing at a time by the reach view's own press (rules/expedition.mjs: its 10 light, its clock, night and
// storm). It stops where that press leaves something to read or ask: a crossing refused, a new part of the day (dusk, night, the day
// turned), a plate lost, the Probe gone dark. Light only: the storm moves by the light a crossing spends. No new save field.
import { DIR_COUNT } from '../data/walk.mjs';
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT } from '../data/codes.mjs';
import { map_go_there_crossings, map_walked_next } from '../state/map-way.mjs';
import { target_place } from '../state/map-target.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { day_part } from '../state/night.mjs';
import { expedition_press } from './expedition.mjs';

const SIDE_ACTION = [ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT];   // the press that crosses each side, in the walk's order

// The press that crosses from his place into `next`, a place beside it.
function press_to(game, next) {
  for (let side = 0; side < DIR_COUNT; side++) if (realm_neighbour(game.cell, side) === next) return SIDE_ACTION[side];
  return -1;
}

// Did the crossing just made leave something he must read before the next one?
function crossing_stops(game, part, hits, spent) {
  return day_part(game.spent) !== part || game.spent < spent || game.strike.hits !== hits || game.strike.dark !== 0;
}

// Crosses the way to the target, a crossing at a time, until he arrives (which clears the target) or a crossing stops him; the target
// stays where he is stopped, so that a second press goes on.
export function go_there(game, world) {
  while (map_go_there_crossings(game) > 0) {
    const from = game.cell;
    const part = day_part(game.spent);
    const hits = game.strike.hits;
    const spent = game.spent;
    expedition_press(game, world, press_to(game, map_walked_next(game, from, target_place(game))));
    if (game.cell === from || crossing_stops(game, part, hits, spent)) return;
  }
}
