// The cold-stones teaching line: after the first expedition, in a place he entered on his last expedition where no stone gives now
// (not warm, no charge; the choice never warms such a place), the box says why, once for the expedition, in the first such place.
// Never on the first expedition, never in a place with no stones. Reads the game; the spend (game.cold_exp) is made by press.mjs.
import { PHASE_PLACE, PHASE_START, MAP_CELLS } from '../data/expedition.mjs';
import { game_place } from '../state/game.mjs';
import { stones_charged, stones_warm } from './stones-warm.mjs';
import { stones_start_signs } from './stones.mjs';

// 1 while the line is due where he stands (world: the realm's stones; null when the caller has none).
export function cold_due(game, world) {
  if (world === null || game.phase !== PHASE_PLACE || game.exp_n <= 1 || game.cold_exp === game.exp_n) return 0;
  const cell = game.cell;
  if (game_place(game, cell).last_in === 0 || world.stones.has[cell] === 0) return 0;
  return stones_charged(game, world, cell) === 0 && stones_warm(game, world, cell) === 0 ? 1 : 0;
}

// 1 on the start map after the first expedition where no warm stone can come at `cell`: the marks the start map draws (`signs`, by realm
// cell: rules/stones.mjs stones_start_signs) hold none there, no stone of its place charged and the set-out from it lighting none in it.
export function cold_start(game, signs, cell) {
  return game.phase === PHASE_START && game.exp_n > 1 && signs[cell] === 0 ? 1 : 0;
}

const REACH_SIGNS = new Uint8Array(MAP_CELLS);

// 1 while a warm stone can still come in the reach of the place he set out from today: the start map's question, asked again where he
// stands (stones_start_signs from game.start_cell: its marks hold one). 0 when none does: the line then stops after its first half.
export function cold_reach(game, world) {
  stones_start_signs(game, world, game.start_cell, game.trip.turn, REACH_SIGNS);
  return REACH_SIGNS.some((sign) => sign !== 0) ? 1 : 0;
}
