// Mud and scree let him on when a grown Tuliko walks at his heel, or when he has already stepped on that tile in this expedition (his own
// path: he can always walk back out). Nobody else's walking changes. The tile must be mud or scree that nothing else shuts (level_soft).
import { T_WADE, T_SCREE } from '../data/walk.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { partner_heel, partner_tulikos } from './partner-lights.mjs';

// Is tile i mud or scree that no line of rock lies over?
export function level_soft(lv, i) {
  const kind = lv.grid.tiles[i];
  return (kind === T_WADE || kind === T_SCREE) && lv.line[i] === 0 ? 1 : 0;
}

// Can a strike be aimed at soft ground i while he stands on tile `at`: only when he is on mud or scree himself, so the middle of a ford
// is no safe spot in a storm (aimed strikes take open ground only: rules/strike.mjs).
export function soft_aimed(lv, i, at) {
  return level_soft(lv, i) * level_soft(lv, at);
}

// Does a Tuliko walk with him so that mud and scree let him on? In a place she is at his heel; on the map, or on the way between places,
// she is along (told to stay is a place's own).
export function partner_crosses(game) {
  return partner_tulikos(game) === 1 && (game.phase !== PHASE_PLACE || partner_heel(game) === 1) ? 1 : 0;
}

// The one record a walk's question carries: the game, and the numbers of the one or two places it reads (first; second for the place a
// step across a side lands in). Filled and used at once, never kept.
const ASK = { game: null, here: -1, across: -1 };

export function soft_ask(game, slot_a, slot_b = -1) {
  ASK.game = game;
  ASK.here = slot_a;
  ASK.across = slot_b;
  return ASK;
}

// Has he stepped on tile (x, y) of the place `slot` this expedition?
export function soft_trodden(game, slot, x, y) {
  return (game.place[slot].trod[y] >>> x) & 1;
}

// Does soft ground i of the place `slot` (level lv) let him on? `ask` null (a read of the level alone): never.
export function soft_lets(ask, slot, lv, i) {
  if (ask === null || level_soft(lv, i) === 0) return 0;
  const width = lv.grid.width;
  return partner_crosses(ask.game) === 1 || (slot >= 0 && soft_trodden(ask.game, slot, i % width, (i / width) | 0) === 1) ? 1 : 0;
}
