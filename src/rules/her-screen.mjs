// The Loika the screen names (the reference's screenLoika, in a place): the named one he faces if she is in sight, else the nearest named
// one in sight (the first of the list on a tie), else none (-1). The field menu's first row, "<name> · her page", and the bottom line's
// "<name> · a wild Loika" are hers. Reads the game; writes nothing.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { sight_has } from './sight.mjs';
import { seen_is_seen } from './seen.mjs';

export function her_screen(g, lv = null) {
  if (g.phase !== PHASE_PLACE || g.slot < 0) return -1;
  const here = g.place[g.slot];
  const fx = g.x + DIR_DX[g.facing];
  const fy = g.y + DIR_DY[g.facing];
  let best = -1;
  let best_d = 99;
  for (let i = 0; i < here.cr_n; i++) {
    if ((SP_FLAGS[here.cr_sp[i]] & SPF_ROUTINE) === 0) continue;   // one that keeps no routine is not named here (the next species jobs)
    if (g.night.named[here.cr_id[i]] === 0 || sight_has(g, here.cr_x[i], here.cr_y[i]) !== 1) continue;
    // the reference's seenFromPlayer: a tile still under the veil is not in sight
    if (lv && !seen_is_seen(g, lv, here.cr_x[i], here.cr_y[i])) continue;
    if (here.cr_x[i] === fx && here.cr_y[i] === fy) return here.cr_id[i];
    const dx = Math.abs(here.cr_x[i] - g.x);
    const dy = Math.abs(here.cr_y[i] - g.y);
    const d = dx > dy ? dx : dy;
    if (d < best_d) { best_d = d; best = here.cr_id[i]; }
  }
  return best;
}
