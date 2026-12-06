// The map's target (docs/map.md): one place he has chosen to go to. The check button on the map sets it on the place under the
// cursor, and again clears it; arriving in the place clears it; a set-out starts without one. The way to it and its price are the map's
// own query (state/map-way.mjs); nothing here spends light.
import { game_set_target } from '../state/game.mjs';

// The check button on the map: the place at `cell` becomes the target, or stops being it when it is. His own place is not one.
export function target_toggle(game, cell) {
  if (cell === game.cell) return;
  game_set_target(game, cell === game.target ? -1 : cell);
}

// He has come into a place: the target clears when it is this one.
export function target_arrive(game) {
  if (game.cell === game.target) game_set_target(game, -1);
}

// A set-out starts without a target.
export function target_clear(game) {
  game_set_target(game, -1);
}
