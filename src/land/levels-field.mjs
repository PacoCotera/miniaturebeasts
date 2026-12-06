// The levels of one realm at tile scale (gen7/levels.mjs:79-209): q = macro + detail + coast in whole numbers (Q16), and the wet flags of
// a cell's tiles.
// land_levels_new(slots) the record; slots is the cache's size in cells (the reference's Maps keep up to 3,000 and 4,000)
// land_levels_set(L, seed, e0, stairs, n, rule) a realm: its seed, its raising height e0 (a Float64Array of RW * RH, rounded once to
// Q16), the stairs [{ X, Y, port }] and the land rule
//   land_levels_wet(L, land, ford, M)               the realm's land codes, fords and wetness the wet field reads
//   land_q_cell(L, X, Y)                            the base of the cell's 24 x 28 q numbers in L.q
//   land_wet_cell(L, X, Y)                          the base of the cell's wet flags in L.wet
// A base is good until the next read of another cell (a cache of fixed slots, never a change of answer).
// Doubles kept as the reference has them: the height read at the warped position (land_height_at), the wetness of the cells
// (Float32Array, as the reference stores it) and its bilinear sum, the noise of the
// wet field (OpenSimplex2) and the comparison with WET_AT; the half-tile positions (gx + 0.5) / CW - 0.5.
import { num_round, num_div, num_shr } from './num.mjs';
import { noise_fbm, noise_sub_seed } from './noise-q.mjs';
import { simplex_field, simplex_at } from './simplex.mjs';
import { land_fields_new, land_fields, land_height_at } from './realm-fields.mjs';
import { RW, RH, NR, clamp } from './realm-k.mjs';
import { CW, CH, CELL_TILES, WET_AT, WET_NOISE, WET_REACH, LAND_POND, LAND_WATER } from './levels-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_coast_q16 } from './levels-field-rim.mjs';
import { cache_slot, cell_key } from './levels-field-tile.mjs';

export const STAIRS_MAX = 4096;
const W2 = 2 * CW;
const H2 = 2 * CH;
const Q16 = 65536;

export function land_levels_new(slots) {
  return {
    slots,
    seed: 0,
    rule: null,
    f: land_fields_new(),
    e0q: new Int32Array(NR),
    stairs_n: 0,
    stair_x: new Int32Array(STAIRS_MAX),
    stair_y: new Int32Array(STAIRS_MAX),
    stair_port: new Int32Array(STAIRS_MAX),
    seeds: new Int32Array(8),
    rim_seed: 0,
    px: 0,
    py: 0,
    nw: null,
    wetc: new Float32Array(NR),
    wet_ready: 0,
    qtags: new Float64Array(slots).fill(NaN),
    q: new Int32Array(slots * CELL_TILES),
    wtags: new Float64Array(slots).fill(NaN),
    wet: new Uint8Array(slots * CELL_TILES),
  };
}

const S_WPX = 0;
const S_WPY = 1;
const S_WBX = 2;
const S_WBY = 3;
const S_DET = 4;

function levels_seeds(L, seed) {
  const sd = noise_sub_seed(seed, 'land', 0);
  const sw = noise_sub_seed(seed, 'land-wobble', 0);
  L.seeds[S_WPX] = noise_sub_seed(sd, 'warpx', 0);
  L.seeds[S_WPY] = noise_sub_seed(sd, 'warpy', 0);
  L.seeds[S_WBX] = noise_sub_seed(sw, 'x', 0);
  L.seeds[S_WBY] = noise_sub_seed(sw, 'y', 0);
  L.seeds[S_DET] = noise_sub_seed(sd, 'detail', 0);
  L.rim_seed = noise_sub_seed(seed, 'rim-wobble', 0);
}

// The realm's levels: the raise line rounded once to Q16 (e0 * 65536, num_round), the stairs copied, the caches emptied.
export function land_levels_set(L, seed, e0, stairs, n, rule) {
  L.seed = seed;
  L.rule = rule;
  land_fields(L.f, seed);
  for (let i = 0; i < NR; i++) L.e0q[i] = num_round(e0[i] * Q16);
  L.stairs_n = Math.min(n, STAIRS_MAX);
  for (let i = 0; i < L.stairs_n; i++) {
    L.stair_x[i] = stairs[i].X;
    L.stair_y[i] = stairs[i].Y;
    L.stair_port[i] = stairs[i].port;
  }
  levels_seeds(L, seed);
  L.nw = simplex_field(seed, 't-wet', 1 / 12, 0, 2);
  L.wet_ready = 0;
  L.qtags.fill(NaN);
  L.wtags.fill(NaN);
}

// The wetness of each cell of the realm (single precision): water 1.05, a ford 0.8, a pond 0.88, else 0.12 + 0.12 M.
export function land_levels_wet(L, land, ford, M) {
  for (let c = 0; c < NR; c++) {
    L.wetc[c] = land[c] === LAND_WATER ? (ford[c] ? 0.8 : 1.05) : land[c] === LAND_POND ? 0.88 : 0.12 + 0.12 * M[c];
  }
  L.wet_ready = 1;
  L.wtags.fill(NaN);
}

function cell_idx(X, Y) {
  return clamp(Y, 0, RH - 1) * RW + clamp(X, 0, RW - 1);
}

// The position the land is read at, in Q8 tiles: moved by the coarse warp (32 and 16 tile noise) and the fine wobble (8 and 4 tile
// noise); out[0], out[1] are the moves along x and y.
function warp_of(L, px, py, out) {
  const r = L.rule;
  const reach = r.warpReach;
  const wob = r.wobbleReach;
  const ws = r.wobbleSpacing;
  const st = r.wobbleStretch;
  const wo = r.wobbleOctaves;
  const s = L.seeds;
  out[0] = ((noise_fbm(px, py, 5, 2, s[S_WPX]) * reach) >> 8) + num_shr(noise_fbm(px, st * py, ws, wo, s[S_WBX]) * wob, 8);
  out[1] = ((noise_fbm(px, py, 5, 2, s[S_WPY]) * reach) >> 8) + num_shr(noise_fbm(st * px, py, ws, wo, s[S_WBY]) * wob, 8);
}

const WARP = new Int32Array(2);

// The raising height at the warped position, bilinear over the four cell centres round it, whole-number weights over 2 CW and 2 CH.
function raise_at(L, un, vn) {
  const X0 = Math.floor(un / W2);
  const Y0 = Math.floor(vn / H2);
  const a = un - X0 * W2;
  const b = vn - Y0 * H2;
  const e = L.e0q;
  const sum = e[cell_idx(X0, Y0)] * (W2 - a) * (H2 - b) + e[cell_idx(X0 + 1, Y0)] * a * (H2 - b)
    + e[cell_idx(X0, Y0 + 1)] * (W2 - a) * b + e[cell_idx(X0 + 1, Y0 + 1)] * a * b;
  return num_div(sum, W2 * H2);
}

// q without its detail term (the reference's qMacro): the realm's height minus its raising height read at the warped position, plus the
// coast. The position the detail is read at is left in L.px, L.py.
export function land_q_macro(L, gx, gy) {
  const px = 256 * gx + 128;
  const py = 256 * gy + 128;
  warp_of(L, px, py, WARP);
  const un = 2 * gx + 1 - CW + num_shr(WARP[0], 7);
  const vn = 2 * gy + 1 - CH + num_shr(WARP[1], 7);
  const h = land_height_at(L.f, (un + CW) / W2 - 0.5, (vn + CH) / H2 - 0.5);
  const macro = num_round(h * Q16) - raise_at(L, un, vn);
  L.px = px + WARP[0];
  L.py = py + WARP[1];
  return macro + land_coast_q16(L.rim_seed, gx, gy);
}

function detail_at(L) {
  return num_shr(noise_fbm(L.px, L.py, 5, 4, L.seeds[S_DET]) * L.rule.detail, 16);
}

// One tile's q (Q16), without making its cell.
export function land_q_tile(L, gx, gy) {
  const m = land_q_macro(L, gx, gy);
  return m + detail_at(L);
}

// Whether q reaches the threshold th: the same answer as land_q_tile(L, gx, gy) >= th. The detail lies within +-2D, so where the macro
// and the coast are further than that from th it is not read.
export function land_q_at_least(L, gx, gy, th) {
  const d = land_q_macro(L, gx, gy) - th;
  const B = 2 * L.rule.detail + 1;
  if (d > B) return true;
  if (d < -B) return false;
  return d + detail_at(L) >= 0;
}

export function land_q_cell(L, X, Y) {
  const key = cell_key(X, Y);
  const slot = cache_slot(key, L.slots);
  const base = slot * CELL_TILES;
  if (L.qtags[slot] === key) return base;
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) L.q[base + ty * CW + tx] = land_q_tile(L, X * CW + tx, Y * CH + ty);
  }
  L.qtags[slot] = key;
  return base;
}

// The wet value of a tile: the four cells' wetness bilinear in the tile's centre (cell units), in the reference's order of terms.
function wet_value(L, gx, gy) {
  const u = (gx + 0.5) / CW - 0.5;
  const v = (gy + 0.5) / CH - 0.5;
  const X0 = Math.floor(u);
  const Y0 = Math.floor(v);
  const a = u - X0;
  const b = v - Y0;
  const wc = L.wetc;
  return wc[cell_idx(X0, Y0)] * (1 - a) * (1 - b) + wc[cell_idx(X0 + 1, Y0)] * a * (1 - b)
    + wc[cell_idx(X0, Y0 + 1)] * (1 - a) * b + wc[cell_idx(X0 + 1, Y0 + 1)] * a * b;
}

// One tile's wet flag (the same as land_wet_cell's), without making the cell.
export function land_wet_tile(L, gx, gy) {
  if (land_inland(gx, gy) < WET_REACH) return 0;
  const w = wet_value(L, gx, gy);
  if (w + WET_NOISE * 1.5 <= WET_AT) return 0;
  return w + WET_NOISE * simplex_at(L.nw, gx, gy) > WET_AT ? 1 : 0;
}

// One cell's 24 x 28 wet flags (1 = water).
export function land_wet_cell(L, X, Y) {
  const key = cell_key(X, Y);
  const slot = cache_slot(key, L.slots);
  const base = slot * CELL_TILES;
  if (L.wtags[slot] === key) return base;
  L.wet.fill(0, base, base + CELL_TILES);
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) {
      const gx = X * CW + tx;
      const gy = Y * CH + ty;
      if (land_inland(gx, gy) < WET_REACH) continue;
      if (wet_value(L, gx, gy) + WET_NOISE * simplex_at(L.nw, gx, gy) > WET_AT) L.wet[base + ty * CW + tx] = 1;
    }
  }
  L.wtags[slot] = key;
  return base;
}

