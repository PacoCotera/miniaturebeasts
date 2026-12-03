// The one sight query (the reference's inSight): is the tile (x, y) in the explorer's sight. Inside the walk view's window, and then within
// the sight's limit: the lamp's at night, the bank's in the fog, none else.
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { sight_d2 } from '../state/read-sight.mjs';

export function sight_has(g, x, y) {
  const dx = x - g.x;
  const dy = y - g.y;
  if (Math.abs(dx) > WINDOW_X || Math.abs(dy) > WINDOW_Y) return 0;
  const lim = sight_d2(g);
  if (lim !== 0 && dx * dx + dy * dy > lim) return 0;
  return 1;
}
