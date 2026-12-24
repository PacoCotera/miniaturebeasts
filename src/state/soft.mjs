// Mud and scree let him on when a grown Tuliko walks at his heel, or when he has already stepped on that tile in this expedition (his own
// path: he can always walk back out). Nobody else's walking changes. The tile must be mud or scree that nothing else shuts (level_soft).
import { level_soft } from './level.mjs';
import { partner_crosses } from './partner-lights.mjs';
import { known_trodden } from './map-known.mjs';

// The one record a walk's question carries: the game, and the numbers of the one or two places it reads (first; second for the place a
// step across a side lands in). Filled and used at once, never kept.
const ASK = { game: null, here: -1, across: -1 };

export function soft_ask(game, slot_a, slot_b = -1) {
  ASK.game = game;
  ASK.here = slot_a;
  ASK.across = slot_b;
  return ASK;
}

// Does soft ground i of the place `slot` (level lv) let him on? `ask` null (a read of the level alone): never.
export function soft_lets(ask, slot, lv, i) {
  if (ask === null || level_soft(lv, i) === 0) return 0;
  const width = lv.grid.width;
  return partner_crosses(ask.game) === 1 || (slot >= 0 && known_trodden(ask.game, slot, i % width, (i / width) | 0) === 1) ? 1 : 0;
}
