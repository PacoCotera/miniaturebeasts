// What the strikes say, read only: where a waiting strike is aimed (for the look job's marks and bolts), the Probe's plates, whether the
// Probe is dark and where the pods that fell lie. Nothing here writes.
import { SCOPE_PLACE } from '../data/strike.mjs';

// The tile of the place `cell` that a waiting strike is aimed at. A warned strike of the place first, else a stray aimed at his tile in it.
// Returns 0 for none, else 1 for a warned strike and 2 for a stray,
// with out.x and out.y filled.
export function strike_tile_aimed(s, cell, out) {
  if (strike_warned_tile(s, cell, out) === 1) return 1;
  return strike_stray_tile(s, cell, out) === 1 ? 2 : 0;
}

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

// The Probe's plates left (the dock's: the tier's as set out). rules/strike.mjs reads it since rewrite-tidy-rules-1, so D7 is not dead.
export function strike_plates(g) {
  return g.dock.exp_shield;
}

// Is the Probe dark (its last plate is gone and no cradle has mended it)?
export function strike_dark(s) {
  return s.dark;
}

// Does the cell hold a skull: the pods that fell lie in its place?
export function strike_skull_at(s, cell) {
  return (s.skull[cell >> 3] >> (cell & 7)) & 1;
}
