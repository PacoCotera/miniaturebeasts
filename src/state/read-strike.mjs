// What the strikes say, read only: where a waiting strike is aimed (for the look job's marks and bolts), the Probe's plates and the plate
// last lost (for the top bar). Nothing here writes.
import { SCOPE_PLACE } from '../data/strike.mjs';

// The tile of the place `cell` that a waiting strike is aimed at. A warned strike of the place first, else a stray aimed at his tile in it.
// Returns 0 for none, else 1 for a warned strike and 2 for a stray,
// with out.x and out.y filled.
export function strike_tile_aimed(s, cell, out) {
  if (s.ps_on[cell] !== 0) {
    out.x = s.ps_x[cell];
    out.y = s.ps_y[cell];
    return 1;
  }
  if (s.stray_on !== 0 && s.stray_scope === SCOPE_PLACE && s.stray_cell === cell) {
    out.x = s.stray_x;
    out.y = s.stray_y;
    return 2;
  }
  return 0;
}

// The cell of the map that a waiting strike is aimed at: the map's warned strike, else a stray aimed at his cell on the map. Returns 0 for
// none, 1 for a warned strike, 2 for a stray, with out.cell filled.
export function strike_cell_aimed(s, out) {
  if (s.ms_on !== 0) {
    out.cell = s.ms_cell;
    return 1;
  }
  if (s.stray_on !== 0 && s.stray_scope !== SCOPE_PLACE) {
    out.cell = s.stray_cell;
    return 2;
  }
  return 0;
}

// The Probe's plates left and the most the expedition has (the dock's: the tier's as set out).
export function strike_plates(g) {
  return g.dock.exp_shield;
}

export function strike_plates_max(g) {
  return g.dock.exp_smax;
}

// Is the Probe dark (its last plate is gone and no cradle has mended it)?
export function strike_dark(s) {
  return s.dark;
}

// What going dark cost: the pods that fell, and each supply lost by MAT_*.
export function strike_cost_pods(s) {
  return s.dark_pods;
}

export function strike_cost_mat(s, k) {
  return s.dark_mat[k];
}

// Does the cell hold a skull: the pods that fell lie in its place?
export function strike_skull_at(s, cell) {
  return (s.skull[cell >> 3] >> (cell & 7)) & 1;
}

// The plate last lost: its place in the bar (-1 for none on this expedition) and the press count it went at.
export function strike_plate_lost(s) {
  return s.lost_i;
}

export function strike_plate_lost_press(s) {
  return s.lost_press;
}
