// The Loika the screen names (the reference's screenLoika, in a place): the first named one in sight of the explorer, else none (-1). The field menu's first row, "<name> · her page", is hers.
// Reads the game; writes nothing.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { feed_in_sight } from './feed.mjs';

export function her_screen(g) {
  if (g.phase !== PHASE_PLACE || g.slot < 0) return -1;
  const here = g.place[g.slot];
  for (let i = 0; i < here.cr_n; i++) {
    if (g.night.named[here.cr_id[i]] !== 0 && feed_in_sight(g, here.cr_x[i], here.cr_y[i]) === 1) return here.cr_id[i];
  }
  return -1;
}
