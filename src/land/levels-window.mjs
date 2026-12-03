// The window of a cell through the land pipeline (gen7/levels.mjs:721-781: windowLevels, windowLevelsMake). The raster is the cell with two
// cells' width round it ((2 * rule.window + 1) cells a side); what the passes do at its rim stays in the ring, so the cell is the same from
// every neighbour's window. The field is the terraced one (levels-window-field), water held low; one raster per boundary of the rule's
// levels (a higher level lies inside the lower), the first cut by the land pipeline (levels-window-pipe).
// A window is a record (win_new); the record V holds two: V.win[0] the window of a cell, V.win[1] the one a bank's verdict asks while the
// first is being made (made with no banks: the reference flips its BANKS_SKIP flag, here it is the window's number).
//   win_new(V)               a window's tables
//   win_make(V, wi, X, Y)    window wi made round the cell: its levels in w.out (W x H), its sites in w.info, its closed parts in w.pk
import { CW, CH, CELL_TILES, RAISE_OFF, LAND_WATER } from './levels-k.mjs';
import { RW } from './realm-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_q_cell, land_wet_cell } from './levels-field.mjs';
import { raster_cleanup } from './levels-raster-clean.mjs';
import { SITES_MAX, RUN_MAX } from './levels-window-k.mjs';
import { in_realm, sitelist_new, pocklist_new } from './levels-window-cmap.mjs';
import { field_rf } from './levels-window-field.mjs';
import { pipe_run } from './levels-window-pipe.mjs';

function u8(n) {
  return new Uint8Array(n);
}

export function win_new(V) {
  const WR = V.rule.window;
  const W = (2 * WR + 1) * CW;
  const H = (2 * WR + 1) * CH;
  const n = W * H;
  return {
    W, H, X: 0, Y: 0, gx0: 0, gy0: 0, skip: 0, q: new Int32Array(n),
    wr: u8(n), held: u8(n), noRaise: u8(n), wblock: u8(n), edge: u8(n), out: u8(n), base: u8(n), below: u8(n), r: u8(n), snap: u8(n),
        tmp: u8(n),
    lk: u8(n), way: u8(n), wk: u8(n), mark: u8(n), blob: new Int32Array(n), tl: new Int32Array(256), shut: new Int32Array(n),
        cb: new Int32Array(4),
    s_n: 0, s_n0: 0, s_lx: new Int32Array(SITES_MAX), s_ly: new Int32Array(SITES_MAX), s_flag: new Uint8Array(SITES_MAX),
    run_x0: new Int32Array(RUN_MAX), run_n: new Int32Array(RUN_MAX), run_y: new Int32Array(RUN_MAX), run_idx: new Int32Array(RUN_MAX),
    run_tmp: new Int32Array(RUN_MAX), changed: 0, again: 0, attempt: 0,
    info: sitelist_new(1), pk: pocklist_new(1),
  };
}

// The field q of the window's cells.
function win_load_q(V, w) {
  const WR = V.rule.window;
  for (let j = 0; j <= 2 * WR; j++) {
    for (let i = 0; i <= 2 * WR; i++) {
      const b = land_q_cell(V.L, w.X - WR + i, w.Y - WR + j);
      for (let ty = 0; ty < CH; ty++) {
        for (let tx = 0; tx < CW; tx++) w.q[(j * CH + ty) * w.W + i * CW + tx] = V.L.q[b + ty * CW + tx];
      }
    }
  }
}

function held_low(w, k) {
  w.held[k] = 1;
  if (w.q[k] >= 0) w.q[k] = -1;
}

// The wet field of the window's cells.
function hold_load(V, w) {
  const WR = V.rule.window;
  for (let j = 0; j <= 2 * WR; j++) {
    for (let i = 0; i <= 2 * WR; i++) {
      const b = land_wet_cell(V.L, w.X - WR + i, w.Y - WR + j);
      for (let ty = 0; ty < CH; ty++) {
        for (let tx = 0; tx < CW; tx++) w.wr[(j * CH + ty) * w.W + i * CW + tx] = V.L.wet[b + ty * CW + tx];
      }
    }
  }
}

// Every tile of the water cells of the window that are not fords is held.
function hold_cells(V, w) {
  const WR = V.rule.window;
  for (let j = 0; j <= 2 * WR; j++) {
    for (let i = 0; i <= 2 * WR; i++) {
      const cx = w.X - WR + i;
      const cy = w.Y - WR + j;
      if (!in_realm(cx, cy) || V.land[cy * RW + cx] !== LAND_WATER || V.ford[cy * RW + cx]) continue;
      for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CW; tx++) held_low(w, (j * CH + ty) * w.W + i * CW + tx);
    }
  }
}

// Water held low: the field is forced under the threshold on the water tiles and one tile round them, and on every tile of a water cell
// that is not a ford (the wet field falls under the threshold at the corners beside dry cells).
function win_hold(V, w) {
  w.wr.fill(0);
  w.held.fill(0);
  if (V.rule.holdWater === 0) return;
  hold_load(V, w);
  for (let y = 0; y < w.H; y++) {
    for (let x = 0; x < w.W; x++) if (wet_near(w, x, y)) held_low(w, y * w.W + x);
  }
  hold_cells(V, w);
}

// A water tile in the 3 x 3 round (x, y) inside the window.
function wet_near(w, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    const yy = y + dy;
    if (yy < 0 || yy >= w.H) continue;
    for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < w.W && w.wr[yy * w.W + x + dx]) return true;
  }
  return false;
}

// The tiles the land rule may not raise (water held low, the coast's twelve tiles), the water that blocks the walk (not a ford) and the
// window's edge band with the coast's.
function band_tile(w, x, y) {
  return x < 2 || y < 2 || x >= w.W - 2 || y >= w.H - 2;
}

function mask_tile(V, w, x, y) {
  const i = y * w.W + x;
  const gx = w.gx0 + x;
  const gy = w.gy0 + y;
  const inl = land_inland(gx, gy);
  const cx = Math.floor(gx / CW);
  const cy = Math.floor(gy / CH);
  w.noRaise[i] = w.held[i] || inl < RAISE_OFF + 1 ? 1 : 0;
  w.wblock[i] = w.wr[i] && !(in_realm(cx, cy) && V.ford[cy * RW + cx]) ? 1 : 0;
  w.edge[i] = band_tile(w, x, y) || inl < 6 ? 1 : 0;
}

function win_masks(V, w) {
  for (let y = 0; y < w.H; y++) {
    for (let x = 0; x < w.W; x++) mask_tile(V, w, x, y);
  }
}

// The first raster: the terraced field's own, cell by cell.
function win_first(V, w) {
  const WR = V.rule.window;
  for (let j = 0; j <= 2 * WR; j++) {
    for (let i = 0; i <= 2 * WR; i++) {
      const s = field_rf(V, w.X - WR + i, w.Y - WR + j);
      for (let ty = 0; ty < CH; ty++) {
        for (let tx = 0; tx < CW; tx++) w.base[(j * CH + ty) * w.W + i * CW + tx] = V.rf_r[s * CELL_TILES + ty * CW + tx];
      }
    }
  }
}

// One raster per boundary (level above k), each cleaned on its own; a higher level lies inside the lower one.
function level_above(V, w, k) {
  const n = w.W * w.H;
  const th = V.rule.levels[k];
  for (let i = 0; i < n; i++) w.base[i] = w.q[i] >= th && !w.held[i] && w.below[i] ? 1 : 0;
  raster_cleanup(V.S, w.r, w.base, w.W, w.H, V.rule, null);
  for (let i = 0; i < n; i++) w.r[i] &= w.below[i];
}

function win_levels(V, w) {
  const n = w.W * w.H;
  w.out.fill(0);
  for (let k = 0; k < V.rule.levels.length; k++) {
    if (k === 0) {
      win_first(V, w);
      pipe_run(V, w);
    } else level_above(V, w, k);
    for (let i = 0; i < n; i++) w.out[i] += w.r[i];
    w.below.set(w.r.subarray(0, n));
  }
}

export function win_make(V, wi, X, Y) {
  const w = V.win[wi];
  w.X = X;
  w.Y = Y;
  w.skip = wi;
  w.gx0 = (X - V.rule.window) * CW;
  w.gy0 = (Y - V.rule.window) * CH;
  w.info.n[0] = 0;
  w.pk.n[0] = 0;
  win_load_q(V, w);
  win_hold(V, w);
  win_masks(V, w);
  win_levels(V, w);
}
