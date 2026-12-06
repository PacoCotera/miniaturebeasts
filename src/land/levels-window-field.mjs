// The terraced field the window's first raster is cut from (gen7/levels.mjs:881-953: rf0Cell, rfCell, rfAt; blockOf0, jogX).
// Columns of the world are cut into blocks of 4 to 7 tiles (super-blocks of SB tiles from a seed offset, each split by its hash into one
// of the compositions of SB into parts 4..7); every row of a block takes one value, the block's mean of the smoothed field against the
// threshold, and a block row holding a tile held low (water and its ring) or the coast's band is low whole. Then a raised part of the field
// under PART_MIN tiles (flooded whole over the world) is lowered. A pure function of the world and the seed: every window reads the same.
//   field_arrays(V)           the tables and scratch this module owns, added to the record V
//   field_seed(V, seed)       the seed's constants (the reference computes them per call)
//   field_rf0(V, X, Y)        the slot of the cell's raised flags before the small parts go (V.rf0_r, a cache of fixed slots)
//   field_rf(V, X, Y)         the slot of the cell's raised flags (V.rf_r)
//   field_at(V, gx, gy)       1 where the field is raised at a world tile (0 beyond the realm)
import { noise_hash2, noise_sub_seed } from './noise-q.mjs';
import { CW, CH, CELL_TILES, WTW, WTH, RAISE_OFF, LAND_WATER } from './levels-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_q_cell, land_wet_cell } from './levels-field.mjs';
import { SB, BMIN, BMAX, JOG_RUN, JOG_X, PART_MIN, NB4X, NB4Y } from './levels-window-k.mjs';
import { cmap_new, cmap_find, cmap_add, cmap_clear, hset_new, hset_reset, hset_has, hset_add, in_realm } from './levels-window-cmap.mjs';
import { RW } from './realm-k.mjs';

// The compositions of SB into parts BMIN..BMAX (none under BMIN left over), in the reference's order.
const COMP_W = SB / BMIN;
const COMPS = { n: 0, len: new Int8Array(128), parts: new Int8Array(128 * COMP_W), acc: new Int8Array(COMP_W) };

function comps_make(left, depth) {
  if (left === 0) {
    COMPS.len[COMPS.n] = depth;
    for (let k = 0; k < depth; k++) COMPS.parts[COMPS.n * COMP_W + k] = COMPS.acc[k];
    COMPS.n++;
    return;
  }
  for (let p = BMIN; p <= Math.min(BMAX, left); p++) {
    if (left - p !== 0 && left - p < BMIN) continue;
    COMPS.acc[depth] = p;
    comps_make(left - p, depth + 1);
  }
}
comps_make(SB, 0);

export function field_arrays(V) {
  const rad = V.rule.smooth | 0;
  const r1 = rad + 5;
  const mx = BMAX + r1 + 1 + JOG_X;
  const w = CW + 2 * mx;
  const h = CH + 2 * r1;
  Object.assign(V, {
    f_rad: rad, f_r1: r1, f_mx: mx, f_w: w, f_h: h,
    f_q: new Int32Array(w * h), f_wr: new Uint8Array(w * h), f_cw8: new Uint8Array(w * h), f_held: new Uint8Array(w * h),
    f_p: new Int32Array((w + 1) * h), f_dy: new Int32Array(2 * rad + 1), f_hw: new Int32Array(2 * rad + 1), f_th: 0,
    k_to: 0, k_ts: 0, k_ro: 0, blk: new Int32Array(3),
    rf0: cmap_new(V.lim.rf0), rf0_r: new Uint8Array((V.lim.rf0 + 1) * CELL_TILES),
    rf: cmap_new(V.lim.rf), rf_r: new Uint8Array((V.lim.rf + 1) * CELL_TILES),
    f_out0: new Uint8Array(CELL_TILES), f_out1: new Uint8Array(CELL_TILES), f_r0c: new Uint8Array(CELL_TILES),
        f_seen: new Uint8Array(CELL_TILES),
    f_qx: new Int32Array(256), f_qy: new Int32Array(256), hs_rf: hset_new(10),
  });
}

// The seed's block offsets: the terrace offset, the composition seed and the jog offset.
export function field_seed(V, seed) {
  V.k_to = noise_hash2(7, 11, noise_sub_seed(seed, 'terrace-o', 0)) % SB;
  V.k_ts = noise_sub_seed(seed, 'terrace', 0);
  V.k_ro = noise_hash2(5, 13, noise_sub_seed(seed, 'jog-r', 0)) % JOG_RUN;
  cmap_clear(V.rf0);
  cmap_clear(V.rf);
}

// [first column, end column, row shift] of the block holding world column gx, in V.blk.
export function field_block(V, gx) {
  const j = Math.floor((gx + V.k_to) / SB);
  const ci = noise_hash2(j, 3, V.k_ts) % COMPS.n;
  const n = COMPS.len[ci];
  let x = j * SB - V.k_to;
  for (let k = 0; k < n; k++) {
    const p = COMPS.parts[ci * COMP_W + k];
    if (gx < x + p || k === n - 1) {
      V.blk[0] = x;
      V.blk[1] = x + p;
      V.blk[2] = k % 2 ? 4 : k === n - 1 && k ? 2 : 0;
      return;
    }
    x += p;
  }
}

// The columns the field is read over in this row (a side wall jogs by this at every band edge).
export function field_jog(V, gy) {
  return Math.floor((gy + V.k_ro) / JOG_RUN) % 2 ? JOG_X : 0;
}

// The q, wet and water-cell flags of the margin window round the cell, then the tiles held low.
// One row ty of the cell (cx, cy) into row y of the margin window; qb and wb are its q and wet bases (wb -1: water is not held).
function load_row(V, cx, gx0, y, ty, qb, wb, water) {
  const { f_w: w, f_q: q, f_wr: wr, f_cw8: cw8 } = V;
  for (let tx = 0; tx < CW; tx++) {
    const x = cx * CW + tx - gx0;
    if (x < 0 || x >= w) continue;
    q[y * w + x] = V.L.q[qb + ty * CW + tx];
    if (wb >= 0) wr[y * w + x] = V.L.wet[wb + ty * CW + tx];
    if (water) cw8[y * w + x] = 1;
  }
}

function load_cell(V, cx, cy, gx0, gy0) {
  const qb = land_q_cell(V.L, cx, cy);
  const wb = V.rule.holdWater !== 0 ? land_wet_cell(V.L, cx, cy) : -1;
  const water = in_realm(cx, cy) && V.land[cy * RW + cx] === LAND_WATER && !V.ford[cy * RW + cx];
  for (let ty = 0; ty < CH; ty++) {
    const y = cy * CH + ty - gy0;
    if (y >= 0 && y < V.f_h) load_row(V, cx, gx0, y, ty, qb, wb, water);
  }
}

// A water tile in the 3 x 3 round tile i.
function wet_round(V, i) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (V.f_wr[i + dy * V.f_w + dx]) return 1;
  return 0;
}

function field_load(V, X, Y) {
  const { f_w: w, f_h: h, f_q: q, f_held: held } = V;
  const gx0 = X * CW - V.f_mx;
  const gy0 = Y * CH - V.f_r1;
  V.f_wr.fill(0);
  V.f_cw8.fill(0);
  for (let cy = Math.floor(gy0 / CH); cy <= Math.floor((gy0 + h - 1) / CH); cy++) {
    for (let cx = Math.floor(gx0 / CW); cx <= Math.floor((gx0 + w - 1) / CW); cx++) load_cell(V, cx, cy, gx0, gy0);
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) held[y * w + x] = V.f_cw8[y * w + x] || wet_round(V, y * w + x);
  }
  for (let i = 0; i < w * h; i++) if (held[i] && q[i] >= 0) q[i] = -1;
}

// The smoothing disc's row offsets and half widths, the threshold and the row prefix sums.
function field_prefix(V) {
  const { f_w: w, f_h: h, f_rad: rad } = V;
  let cnt = 0;
  for (let dy = -rad; dy <= rad; dy++) {
    let hw = 0;
    if (rad) while ((hw + 1) * (hw + 1) + dy * dy <= rad * rad + rad) hw++;
    V.f_dy[dy + rad] = dy;
    V.f_hw[dy + rad] = hw;
    cnt += 2 * hw + 1;
  }
  V.f_th = V.rule.levels[0] * cnt;
  const w1 = w + 1;
  for (let y = 0; y < h; y++) {
    let a = 0;
    const o = y * w1;
    for (let x = 0; x < w; x++) {
      a += V.f_q[y * w + x];
      V.f_p[o + x + 1] = a;
    }
  }
}

function field_sum(V, x, y) {
  const w1 = V.f_w + 1;
  let s = 0;
  for (let r = 0; r < V.f_dy.length; r++) {
    const o = (y + V.f_dy[r]) * w1 + x;
    s += V.f_p[o + V.f_hw[r] + 1] - V.f_p[o - V.f_hw[r]];
  }
  return s;
}

// One block of a row of the cell: its raised flags, the tile the next block starts at.
function field_run(V, X, Y, ty, tx, out) {
  const { f_w: w, f_mx: MX, f_r1: R1 } = V;
  const gx0 = X * CW - MX;
  const jx = field_jog(V, Y * CH + ty);
  field_block(V, X * CW + tx - jx);
  const sy = V.blk[2];
  const b1 = V.blk[1] + jx;
  const xa = V.blk[0] + jx - gx0;
  const xb = b1 - gx0;
  const y = ty + R1 - sy;
  let s = 0;
  let low = false;
  for (let x = xa; x < xb; x++) {
    if (V.f_held[y * w + x - jx] || land_inland(gx0 + x - jx, Y * CH + ty - sy) < RAISE_OFF + 1) {
      low = true;
      break;
    }
    s += field_sum(V, x - jx, y);
  }
  if (!low && s >= V.f_th * (xb - xa)) for (let x = Math.max(xa, MX); x < Math.min(xb, MX + CW); x++) out[ty * CW + x - MX] = 1;
  return b1 - X * CW;
}

function rf0_make(V, X, Y, out) {
  out.fill(0);
  if (!in_realm(X, Y)) return;
  field_load(V, X, Y);
  field_prefix(V);
  for (let ty = 0; ty < CH; ty++) {
    let tx = 0;
    while (tx < CW) tx = field_run(V, X, Y, ty, tx, out);
  }
}

export function field_rf0(V, X, Y) {
  let s = cmap_find(V.rf0, X, Y);
  if (s >= 0) return s;
  rf0_make(V, X, Y, V.f_out0);
  s = cmap_add(V.rf0, X, Y);
  V.rf0_r.set(V.f_out0, s * CELL_TILES);
  return s;
}

function field_at0(V, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= WTW || gy >= WTH) return 0;
  const X = (gx / CW) | 0;
  const Y = (gy / CH) | 0;
  return V.rf0_r[field_rf0(V, X, Y) * CELL_TILES + (gy - Y * CH) * CW + gx - X * CW];
}

// The raised part of the pre-field holding tile i of the cell, flooded to PART_MIN tiles; a part under it is lowered in `out`.
function flood_grow(V, gx, gy) {
  const hs = V.hs_rf;
  const qx = V.f_qx;
  const qy = V.f_qy;
  hset_reset(hs);
  hset_add(hs, gy * 8192 + gx);
  qx[0] = gx;
  qy[0] = gy;
  let n = 1;
  for (let h = 0; h < n && n < PART_MIN; h++) {
    for (let d = 0; d < 4; d++) {
      const x = qx[h] + NB4X[d];
      const y = qy[h] + NB4Y[d];
      if (hset_has(hs, y * 8192 + x) || !field_at0(V, x, y)) continue;
      hset_add(hs, y * 8192 + x);
      qx[n] = x;
      qy[n] = y;
      n++;
    }
  }
  return n;
}

function field_flood(V, X, Y, i, out, seen) {
  const n = flood_grow(V, X * CW + (i % CW), Y * CH + ((i / CW) | 0));
  const qx = V.f_qx;
  const qy = V.f_qy;
  const small = n < PART_MIN;
  for (let m = 0; m < n; m++) {
    const x = qx[m];
    const y = qy[m];
    if (x < X * CW || x >= X * CW + CW || y < Y * CH || y >= Y * CH + CH) continue;
    const j = (y - Y * CH) * CW + x - X * CW;
    seen[j] = 1;
    if (small) out[j] = 0;
  }
}

export function field_rf(V, X, Y) {
  let s = cmap_find(V.rf, X, Y);
  if (s >= 0) return s;
  const s0 = field_rf0(V, X, Y);
  const out = V.f_out1;
  const r0 = V.f_r0c;
  const seen = V.f_seen;
  for (let i = 0; i < CELL_TILES; i++) r0[i] = V.rf0_r[s0 * CELL_TILES + i];
  out.set(r0);
  seen.fill(0);
  for (let i = 0; i < CELL_TILES; i++) if (r0[i] && !seen[i]) field_flood(V, X, Y, i, out, seen);
  s = cmap_add(V.rf, X, Y);
  V.rf_r.set(out, s * CELL_TILES);
  return s;
}

export function field_at(V, gx, gy) {
  if (gx < 0 || gy < 0 || gx >= WTW || gy >= WTH) return 0;
  const X = (gx / CW) | 0;
  const Y = (gy / CH) | 0;
  let s = cmap_find(V.rf, X, Y);
  if (s < 0) s = field_rf(V, X, Y);
  return V.rf_r[s * CELL_TILES + (gy - Y * CH) * CW + gx - X * CW];
}
