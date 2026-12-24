// Mud and scree let him on when a grown Tuliko walks at his heel, or when he has already stepped on that tile in this expedition (his own
// path: he can always walk back out). Nobody else's walking changes. The tile must be mud or scree that nothing else shuts (level_soft).
import { level_soft } from './level.mjs';
import { partner_crosses } from './partner-lights.mjs';
import { known_trodden } from './map-known.mjs';

// Does soft ground i of the place `slot` (level lv) let him on? `game` null (a read of the level alone): never.
export function soft_lets(game, slot, lv, i) {
  if (game === null || level_soft(lv, i) === 0) return 0;
  const width = lv.grid.width;
  return partner_crosses(game) === 1 || (slot >= 0 && known_trodden(game, slot, i % width, (i / width) | 0) === 1) ? 1 : 0;
}
