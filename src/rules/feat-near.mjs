// The set piece of a kind nearest a tile: the Tuikis's cup and burrow and the Peplos's cup (rules/sites.mjs, rules/sites-peplos.mjs).
// Reads the level; writes only the list it is handed.
import { cheb } from './cheb.mjs';

// The feature of `kind` nearest the one-site list `from` within `reach` tiles, the first of a tie, into `out` (`from` may be `out`, read
// first); 0 when none, and `out` is left as it was.
export function feature_nearest(level, kind, from, reach, out) {
  const sx = from.x[0];
  const sy = from.y[0];
  let best_dist = reach + 1;
  for (let slot = 0; slot < level.feat_n; slot++) {
    const dist = level.feat_kind[slot] === kind ? cheb(level.feat_x[slot], level.feat_y[slot], sx, sy) : best_dist;
    if (dist >= best_dist) continue;
    best_dist = dist;
    out.x[0] = level.feat_x[slot];
    out.y[0] = level.feat_y[slot];
  }
  return best_dist <= reach ? 1 : 0;
}
