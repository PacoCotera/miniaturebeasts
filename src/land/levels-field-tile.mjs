// The fields at tile scale (gen7/levels.mjs:58-77, tileFields): the three-field sample (height, wildness, rockiness) of each tile of a
// cell, 24 x 28, read at the tile's centre in cell units
// (a cell's centre is its integer coordinate) and kept in single precision as the reference keeps them (Math.fround, here the
// Float32Array store).
// The reference keeps each cell's arrays in a Map cleared at 3,000 cells. The port keeps a cache of fixed slots, one slot a cell key (key
// mod slots): a read that finds another cell in the slot
// makes the cell again, so the cache never changes an answer (the checker reads 2,000 cells in a seeded order with 16 slots and with
// 4,000). The answer is the base of the cell's
// numbers in the record's three arrays, good until the next call.
import { land_fields_new, land_fields, land_fields_at } from './realm-fields.mjs';
import { CW, CH, CELL_TILES, KEY_SPAN, KEY_SKEW } from './levels-k.mjs';

// The slot of a cell key in a cache of n slots (a key may be negative).
export function cache_slot(key, n) {
  return ((key % n) + n) % n;
}

// The key of a cell: the reference's (X + 8) * 1000 + (Y + 8).
export function cell_key(X, Y) {
  return (X + KEY_SKEW) * KEY_SPAN + (Y + KEY_SKEW);
}

export function land_tile_new(slots) {
  return {
    slots,
    seed: -1,
    f: land_fields_new(),
    out: { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 },
    tags: new Float64Array(slots).fill(NaN),
    height: new Float32Array(slots * CELL_TILES),
    wild: new Float32Array(slots * CELL_TILES),
    rock: new Float32Array(slots * CELL_TILES),
  };
}

// A seed: the fields of the realm are made, the cache is emptied.
export function land_tile_seed(T, seed) {
  land_fields(T.f, seed);
  T.seed = seed;
  T.tags.fill(NaN);
}

function fill_cell(T, base, X, Y) {
  const o = T.out;
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) {
      const gx = X * CW + tx;
      const gy = Y * CH + ty;
      const k = base + ty * CW + tx;
      land_fields_at(T.f, (gx + 0.5) / CW - 0.5, (gy + 0.5) / CH - 0.5, o);
      T.height[k] = o.height;
      T.wild[k] = o.wildness;
      T.rock[k] = o.rockiness;
    }
  }
}

// The cell's tile fields: the base of its CELL_TILES numbers in T.height, T.wild and T.rock.
export function land_tile_fields(T, X, Y) {
  const key = cell_key(X, Y);
  const slot = cache_slot(key, T.slots);
  const base = slot * CELL_TILES;
  if (T.tags[slot] === key) return base;
  fill_cell(T, base, X, Y);
  T.tags[slot] = key;
  return base;
}
