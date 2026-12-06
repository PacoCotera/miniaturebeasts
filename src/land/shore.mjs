// The shore of a wide-water cell (reference gen7/shore7.mjs): a line that wanders across the seam between a wide-water cell and a land
// cell, one pure function of the world tile, the realm's
// wide-water cells and the seed. The record is the context C (ctx.mjs); the reference's Maps of tables by salt are fixed tables here, one a
// seam line, made when first read.
//   land_shore_arrays(C)            the tables (the context's record calls it once)
//   land_shore_seed(C, seed)        the salt of a seed; every table is forgotten
//   land_shore_value(C, gx, gy, out) the shore's signed value at a tile: positive is sea, zero and below is land, its size the distance to
//   the line in tiles. It answers a CODE, and the number in out[0]:
//        SHORE_NONE (0)   the reference's null: the tile is a ford's, or on land more than SHORE_A + 1 from every seam; out[0] is NaN
//        SHORE_VALUE (1)  a number, out[0]
//        SHORE_DEEP (2)   the reference's Infinity: deep inside the water, no seam reaches; out[0] is Infinity
//   land_is_sea(C, gx, gy)          1 where the shore's value is a number or Infinity above zero
//   land_sand_width(C, gx, gy)      the sand strip's width at a tile, 2 or 3, in runs of a few tiles
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_hypot } from './num.mjs';
import { RW, RH } from './realm-k.mjs';
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { land_wide_at, land_water_at } from './ctx-cells.mjs';

export const SHORE_A = 8;            // tiles the line may stand off the cell seam, each way
const SHORE_SAND = 3;                // the widest strip of sand beside the water
export const SHORE_SHALLOW = 5;      // tiles of shallows along the line
export const SHORE_BEACH = 3;        // tiles of beach on the land side of the line
export const SHORE_NONE = 0;
export const SHORE_VALUE = 1;
export const SHORE_DEEP = 2;

const LINES_X = RW + 3;              // the seam lines of an axis: a cell edge from one cell outside the realm to one beyond
const LINES_Y = RH + 3;
const BASE_Y = LINES_X * WTH;        // the tables of axis 1 follow those of axis 0

export function land_shore_arrays(C) {
  C.sh_salt = 0;
  C.sh_have = new Uint8Array(LINES_X + LINES_Y);
  C.sh_tab = new Int8Array(BASE_Y + LINES_Y * WTW);
  C.sh_out = new Float64Array(2);
  C.sh_seam = new Float64Array(2);
  C.sh_any = 0;
}

export function land_shore_seed(C, seed) {
  C.sh_salt = dice_end(dice_str(dice_int(dice_start(), seed), 'shore7')) | 0;
  C.sh_have.fill(0);
}

function mix(a, b, s) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + s, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// The offsets along one seam line: stretches of 3 tiles, each a step of 1 to 3 from the one before (reflected inside the range).
function table_fill(tab, base, n, s) {
  let o = Math.floor(mix(1, 2, s) * (2 * SHORE_A + 1)) - SHORE_A;
  for (let pos = 0, k = 0; pos < n; k++) {
    const r = mix(k, 13, s);
    const mag = r < 0.5 ? 1 : r < 0.85 ? 2 : 3;
    const sg = mix(k, 17, s) < Math.max(0.1, Math.min(0.9, 0.5 + o * 0.045)) ? -1 : 1;
    let o2 = o + sg * mag;
    if (o2 > SHORE_A || o2 < -SHORE_A) o2 = o - sg * mag;
    o = o2;
    for (let j = 0; j < 3 && pos < n; j++) tab[base + pos++] = o;
  }
}

// The base of the table of a seam line in C.sh_tab (axis 0: a vertical line at x = line; axis 1: a horizontal one at y = line).
function table_base(C, axis, line) {
  const idx = (axis === 0 ? line / CW : line / CH) + 1;
  const slot = axis === 0 ? idx : LINES_X + idx;
  const n = axis === 0 ? WTH : WTW;
  const base = axis === 0 ? idx * WTH : BASE_Y + idx * WTW;
  if (C.sh_have[slot] === 0) {
    table_fill(C.sh_tab, base, n, C.sh_salt + axis * 7919 + line * 104729);
    C.sh_have[slot] = 1;
  }
  return base;
}

// The seam of the cell (nx, ny) as the tile (gx, gy) sees it: out[0] = the tile's distance to the cell, out[1] = the offset of the line
// there. Answers 0 when the line cannot reach.
function seam_read(C, nx, ny, gx, gy, out) {
  const px = gx + 0.5;
  const py = gy + 0.5;
  const x0 = nx * CW;
  const y0 = ny * CH;
  const dx = Math.max(x0 - px, 0, px - (x0 + CW));
  const dy = Math.max(y0 - py, 0, py - (y0 + CH));
  const d = num_hypot(dx, dy);
  if (d >= SHORE_A + 1) return 0;
  const vertical = dx >= dy;
  const line = vertical ? (px < x0 ? x0 : x0 + CW) : (py < y0 ? y0 : y0 + CH);
  const n = vertical ? WTH : WTW;
  const a = Math.max(0, Math.min(n - 1, vertical ? gy : gx));
  out[0] = d;
  out[1] = C.sh_tab[table_base(C, vertical ? 0 : 1, line) + a];
  return 1;
}

// The seam's pull on v: a wide cell is held back by the smallest d + o, land is reached by the largest o - d.
function seam_pull(is_wide, v, d, o) {
  if (is_wide) return d + o < v ? d + o : v;
  return o - d > v ? o - d : v;
}

// A neighbour cell counts when it is a land cell for a wide cell, and a wide cell for land.
function seam_counts(C, is_wide, nx, ny) {
  return is_wide ? !land_water_at(C, nx, ny) : land_wide_at(C, nx, ny);
}

// The neighbour (cx + i, cy + j) of the tile's cell as a seam: v pulled by it, and C.sh_any set, when it counts and its line reaches it.
function seam_step(C, is_wide, cx, cy, i, j, gx, gy, v) {
  if ((i === 0 && j === 0) || !seam_counts(C, is_wide, cx + i, cy + j)) return v;
  if (!seam_read(C, cx + i, cy + j, gx, gy, C.sh_seam)) return v;
  C.sh_any = 1;
  return seam_pull(is_wide, v, C.sh_seam[0], C.sh_seam[1]);
}

export function land_shore_value(C, gx, gy, out) {
  const cx = Math.floor(gx / CW);
  const cy = Math.floor(gy / CH);
  const is_wide = land_wide_at(C, cx, cy);
  out[0] = NaN;
  if (!is_wide && land_water_at(C, cx, cy)) return SHORE_NONE;
  let v = is_wide ? Infinity : -Infinity;
  C.sh_any = 0;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) v = seam_step(C, is_wide, cx, cy, i, j, gx, gy, v);
  }
  if (is_wide) {
    out[0] = v;
    return v === Infinity ? SHORE_DEEP : SHORE_VALUE;
  }
  if (C.sh_any === 0) return SHORE_NONE;
  out[0] = v;
  return SHORE_VALUE;
}

export function land_is_sea(C, gx, gy) {
  const code = land_shore_value(C, gx, gy, C.sh_out);
  return code !== SHORE_NONE && C.sh_out[0] > 0 ? 1 : 0;
}

export function land_sand_width(C, gx, gy) {
  return mix(Math.floor(gx / 3), Math.floor(gy / 3), C.sh_salt + 307) < 0.5 ? SHORE_SAND : 2;
}
