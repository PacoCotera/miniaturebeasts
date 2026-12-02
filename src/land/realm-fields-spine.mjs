// The realm's blend of slot values over two cells at each shared border, and the height drawn as spines (gen7/world.mjs:59-76, 119-143:
// axisBlend, BL, blend, slotCells, quantile, spined).
// The reference keeps its blend table in a constant made at load, and sorts each slot's heights with Array.prototype.sort; here the table
// is a record the caller holds (blend_new, blend_fill),
// and the slot's heights are sorted with num_sort on the cell numbers. Every slot's raising height is the 70% quantile whatever its biome
// (RAISE_LINE in realm-k.mjs), so no biome is read.
//   blend record { idx: Int8Array(NR * 4), w: Float64Array(NR * 4) }: per realm cell the four slot indices and their weights

import { num_sort } from './num.mjs';
import { shape_spine } from './realm-shape.mjs';
import { NR, RW, RH, MW, MH, ATLAS, BLEND, SLOT_COUNT, RAISE_LINE, QUANTILE_MIN, QUANTILE_MAX, clamp } from './realm-k.mjs';

export function blend_new() {
  return { idx: new Int8Array(NR * 4), w: new Float64Array(NR * 4), s: 0, o: 0, wt: 0 };
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// One axis of the blend for the cell coordinate X in n slots of the given size: the cell's slot b.s, the slot it blends with b.o, and the
// share b.wt of that other slot.
function axis_blend(X, size, n, b) {
  const s = (X / size) | 0;
  const l = X - s * size;
  const dl = l + 0.5;
  const dr = size - l - 0.5;
  b.s = s;
  b.o = s;
  b.wt = 0;
  if (dl < BLEND && s > 0) {
    b.o = s - 1;
    b.wt = 0.5 * (1 - smooth(dl / BLEND));
  } else if (dr < BLEND && s < n - 1) {
    b.o = s + 1;
    b.wt = 0.5 * (1 - smooth(dr / BLEND));
  }
}

// Fills the table: per realm cell the four slot indices (own, x-neighbour, y-neighbour, both) and their weights.
export function blend_fill(bl) {
  for (let Y = 0; Y < RH; Y++) {
    for (let X = 0; X < RW; X++) {
      const c = Y * RW + X;
      axis_blend(X, MW, ATLAS, bl);
      const sx = bl.s;
      const ox = bl.o;
      const wx = bl.wt;
      axis_blend(Y, MH, ATLAS, bl);
      const sy = bl.s;
      const oy = bl.o;
      const wy = bl.wt;
      bl.idx[4 * c] = sy * ATLAS + sx;
      bl.idx[4 * c + 1] = sy * ATLAS + ox;
      bl.idx[4 * c + 2] = oy * ATLAS + sx;
      bl.idx[4 * c + 3] = oy * ATLAS + ox;
      bl.w[4 * c] = (1 - wx) * (1 - wy);
      bl.w[4 * c + 1] = wx * (1 - wy);
      bl.w[4 * c + 2] = (1 - wx) * wy;
      bl.w[4 * c + 3] = wx * wy;
    }
  }
}

// out[c] = the four slot values of cell c by their weights, added in the reference's order.
export function blend_apply(bl, vals, out) {
  for (let c = 0; c < NR; c++) {
    const k = 4 * c;
    const s = vals[bl.idx[k]] * bl.w[k] + vals[bl.idx[k + 1]] * bl.w[k + 1] + vals[bl.idx[k + 2]] * bl.w[k + 2];
    out[c] = s + vals[bl.idx[k + 3]] * bl.w[k + 3];
  }
}

function by_height(a, b, E) {
  return E[a] - E[b];
}

// The p quantile of slot s's heights: the cells of the slot sorted by height, the one at floor(p * (n - 1)); cells and tmp are scratch of
// SLOT_CELLS.
function slot_quantile(E, s, p, cells, tmp) {
  const ax = s % ATLAS;
  const ay = (s / ATLAS) | 0;
  let n = 0;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) cells[n++] = (ay * MH + y) * RW + ax * MW + x;
  num_sort(cells, n, by_height, E, tmp);
  return E[cells[clamp(Math.floor(p * (n - 1)), 0, n - 1)]];
}

// The height with its ranges drawn as spines (the reference's spined): the raising height of each slot, blended, is where a range starts.
// f is the fields record; out gets the height.
export function fields_spined(f, E, out) {
  const p = clamp(RAISE_LINE / 100, QUANTILE_MIN, QUANTILE_MAX);
  const q = f.slot_q;
  for (let s = 0; s < SLOT_COUNT; s++) q[s] = slot_quantile(E, s, p, f.cells, f.tmp);
  blend_apply(f.bl, q, f.e0);
  f.avoid.fill(0);
  shape_spine(f.ws, E, f.e0, f.avoid, RW, RH, out);
}
