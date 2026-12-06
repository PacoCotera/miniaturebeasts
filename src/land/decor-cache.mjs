// A cache of fixed slots keyed by a tile (x, y): direct mapped, so a slot holds the last tile that hashed to it. It never changes an
// answer: a miss makes the answer again from the world.
// The reference's memo Maps (tile classes, plain tiles, shrubs, ground entries) are these; their size is fixed, not grown and cleared.
export const MISS = -1000;
const EMPTY = 0x7fffffff;

// bits: the slot count is 2^bits; dbl: the values are doubles (a Float64Array) instead of whole numbers.
export function cache_new(bits, dbl) {
  const n = 1 << bits;
  return { mask: n - 1, kx: new Int32Array(n).fill(EMPTY), ky: new Int32Array(n), v: dbl ? new Float64Array(n) : new Int32Array(n) };
}

function slot_of(c, x, y) {
  const h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663);
  return (h ^ (h >>> 15)) & c.mask;
}

// The value kept for the tile, or MISS.
export function cache_get(c, x, y) {
  const s = slot_of(c, x, y);
  return c.kx[s] === x && c.ky[s] === y ? c.v[s] : MISS;
}

export function cache_put(c, x, y, v) {
  const s = slot_of(c, x, y);
  c.kx[s] = x;
  c.ky[s] = y;
  c.v[s] = v;
}

// Does the double cache hold the tile? (a double cache has no MISS value to answer)
export function cache_has(c, x, y) {
  const s = slot_of(c, x, y);
  return c.kx[s] === x && c.ky[s] === y;
}

export function cache_peek(c, x, y) {
  return c.v[slot_of(c, x, y)];
}
