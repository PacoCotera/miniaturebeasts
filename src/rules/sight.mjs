// The one sight query (the reference's inSight): is the tile (x, y) in the explorer's sight. Inside the walk view's window, and then within
// the sight's limit: the lamp's at night, the bank's in the fog, none else.
import { WINDOW_X, WINDOW_Y } from '../data/night.mjs';
import { sight_d2 } from '../state/night.mjs';

// Is the tile (x, y) within the sight's limit, wherever the walk view's window lies: the reference's inSight itself.
export function sight_reaches(g, x, y) {
  const dx = x - g.x;
  const dy = y - g.y;
  const lim = sight_d2(g);
  return lim === 0 || dx * dx + dy * dy <= lim ? 1 : 0;
}

export function sight_has(g, x, y) {
  if (Math.abs(x - g.x) > WINDOW_X || Math.abs(y - g.y) > WINDOW_Y) return 0;
  return sight_reaches(g, x, y);
}
