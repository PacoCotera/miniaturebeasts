// What the strikes say, read only: where a waiting strike is aimed (the outline and the tag's keep-clear ask for each, since both can
// wait at once), where the pods that fell lie. Nothing here writes.
import { SCOPE_PLACE } from '../data/strike.mjs';

// The tile of the place `cell` its own warned strike is aimed at: 1 with out.x and out.y filled, else 0.
export function strike_warned_tile(s, cell, out) {
  if (s.ps_on[cell] === 0) return 0;
  out.x = s.ps_x[cell];
  out.y = s.ps_y[cell];
  return 1;
}

// The tile of the place `cell` a stray strike aimed at his tile in it waits for: 1 with out.x and out.y filled, else 0.
export function strike_stray_tile(s, cell, out) {
  if (s.stray_on === 0 || s.stray_scope !== SCOPE_PLACE || s.stray_cell !== cell) return 0;
  out.x = s.stray_x;
  out.y = s.stray_y;
  return 1;
}

// Does the cell hold a skull: the pods that fell lie in its place?
export function strike_skull_at(s, cell) {
  return (s.skull[cell >> 3] >> (cell & 7)) & 1;
}
