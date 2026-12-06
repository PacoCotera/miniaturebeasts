// The realm's cell grid, as the reference's `geom` has it: cells in rows of rw, neighbours in the order north, east, south, west.

export function grid_make(rw, rh) {
  return { rw, rh, nr: rw * rh };
}

export function gx(g, c) {
  return c % g.rw;
}

export function gy(g, c) {
  return (c / g.rw) | 0;
}

export function in_grid(g, x, y) {
  return x >= 0 && y >= 0 && x < g.rw && y < g.rh;
}

// The k-th (0 to 3) 4-neighbour of cell c, or -1 where the grid ends.
export function nb_at(g, c, k) {
  if (k === 0) return c >= g.rw ? c - g.rw : -1;
  if (k === 1) return c % g.rw < g.rw - 1 ? c + 1 : -1;
  if (k === 2) return c < g.nr - g.rw ? c + g.rw : -1;
  return c % g.rw > 0 ? c - 1 : -1;
}

// Chebyshev distance of two cells.
export function cheb(g, a, b) {
  return Math.max(Math.abs(gx(g, a) - gx(g, b)), Math.abs(gy(g, a) - gy(g, b)));
}

// Whether any 4-neighbour of c holds a non-zero byte of `bytes`.
export function nb_any(g, c, bytes) {
  for (let k = 0; k < 4; k++) {
    const n = nb_at(g, c, k);
    if (n >= 0 && bytes[n]) return true;
  }
  return false;
}
