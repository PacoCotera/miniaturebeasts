// The cold-stones teaching line: after the first expedition, in a place he entered on his last expedition where no stone gives now
// (not warm, no charge; warm_choose never warms such a place), the box says why, once for the expedition, in the first such place.
// Never on the first expedition, never in a place with no stones. Reads the game; the spend (game.cold_exp) is made by press.mjs.
import { PHASE_PLACE, PHASE_START } from '../data/expedition.mjs';
import { game_place } from '../state/game.mjs';
import { stones_charged, stones_warm } from './stones-warm.mjs';

// 1 while the line is due where he stands (world: the realm's stones; null when the caller has none).
export function cold_due(game, world) {
  if (world === null || game.phase !== PHASE_PLACE || game.exp_n <= 1 || game.cold_exp === game.exp_n) return 0;
  const cell = game.cell;
  if (game_place(game, cell).last_in === 0 || world.stones.has[cell] === 0) return 0;
  return stones_charged(game, world, cell) === 0 && stones_warm(game, world, cell) === 0 ? 1 : 0;
}

// 1 on the start map after the first expedition where no warm stone can come at `cell`: no charged stone, and he entered it on his last
// expedition (set_out never warms such a place) or it has no stones at all. Never from the last list: set_out chooses a new one.
export function cold_start(game, world, cell) {
  if (game.phase !== PHASE_START || game.exp_n <= 1 || stones_charged(game, world, cell) !== 0) return 0;
  return game_place(game, cell).last_in !== 0 || world.stones.has[cell] === 0 ? 1 : 0;
}
