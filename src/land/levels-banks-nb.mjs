// The land the windows make with no banks (gen7/levels.mjs:728-734, 1017-1047: noBankWindow, landNB, landComp, noBankPockets). A bank's
// verdict asks what the plain rules leave of a raised part, so the window of a cell is made with no banks (the nested window, V.win[1]) and
// what the verdict reads of it is kept: the raised flags of its centre cell, its sites, its closed parts (pockets). The reference keeps
// whole
// windows in a Map of 13 and the two derived lists in Maps of 600 and 400, each cleared at its size; the same clears are kept here, because
// which windows are held decides which window a verdict asks (any of them tells the same: the checker reads two sizes).
//   nb_arrays(V)           the three caches and the scratch
//   nb_land(V, X, Y)       the slot of the cell in V.nbl: V.nbl_r (its raised flags without banks) and V.nbl_sites
//   nb_pockets(V, X, Y)    the slot of the cell in V.pkr: its closed parts V.pkr_list
//   nb_comp(V, id)         the biggest raised piece of 230 tiles or more of the no-bank land through the part that no way-up site stands
//                          on: V.comp = [n, x0, y0, x1, y1]; 1 when there is one
import { CW, CH, CELL_TILES, WTW, WTH } from './levels-k.mjs';
import { FILL_UNDER, BANK_FLOOD, NB4X, NB4Y, QUEUE_MAX, COMPS_MAX, SITES_MAX } from './levels-window-k.mjs';
import { cmap_new, cmap_find, cmap_add, in_realm, sitelist_new, sitelist_copy, pocklist_new,
    pocklist_copy } from './levels-window-cmap.mjs';

export function nb_arrays(V) {
  const L = V.lim;
  Object.assign(V, {
    nbw: cmap_new(L.nbw), nbw_r: new Uint8Array((L.nbw + 2) * CELL_TILES), nbw_sites: sitelist_new(L.nbw + 2),
        nbw_pk: pocklist_new(L.nbw + 2),
    nbw_cell: new Int32Array(2 * (L.nbw + 2)),
    nbl: cmap_new(L.land), nbl_r: new Uint8Array((L.land + 2) * CELL_TILES), nbl_sites: sitelist_new(L.land + 2),
    pkr: cmap_new(L.pkr), pkr_list: pocklist_new(L.pkr + 2),
    l2: new Int32Array(WTW * WTH), l2_gen: 0, nbq: new Int32Array(QUEUE_MAX), comp: new Int32Array(5),
    c_n: new Int32Array(COMPS_MAX), c_big: new Uint8Array(COMPS_MAX), c_box: new Int32Array(COMPS_MAX * 4),
  });
}

// The cell's window made with no banks, kept; returns its slot in V.nbw.
function nb_window(V, X, Y) {
  const hit = cmap_find(V.nbw, X, Y);
  if (hit >= 0) return hit;
  V.hook_window(V, 1, X, Y);
  const s = cmap_add(V.nbw, X, Y);
  const w = V.win[1];
  V.nbw_cell[2 * s] = X;
  V.nbw_cell[2 * s + 1] = Y;
  const o = V.rule.window;
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) V.nbw_r[s * CELL_TILES + ty * CW + tx] = w.out[(o * CH + ty) * w.W + o * CW + tx] ? 1 : 0;
  }
  sitelist_copy(V.nbw_sites, s, w.info, 0);
  pocklist_copy(V.nbw_pk, s, w.pk, 0);
  return s;
}

// One cell of the land the windows make with no banks: its raised flags and the way-up sites that window holds.
export function nb_land(V, X, Y) {
  const hit = cmap_find(V.nbl, X, Y);
  if (hit >= 0) return hit;
  const w = in_realm(X, Y) ? nb_window(V, X, Y) : -1;
  const s = cmap_add(V.nbl, X, Y);
  V.nbl_sites.n[s] = 0;
  V.nbl_r.fill(0, s * CELL_TILES, (s + 1) * CELL_TILES);
  if (w >= 0) {
    for (let i = 0; i < CELL_TILES; i++) V.nbl_r[s * CELL_TILES + i] = V.nbw_r[w * CELL_TILES + i];
    sitelist_copy(V.nbl_sites, s, V.nbw_sites, w);
  }
  return s;
}

// The closed parts of the cell's no-bank window, kept per cell.
export function nb_pockets(V, X, Y) {
  const hit = cmap_find(V.pkr, X, Y);
  if (hit >= 0) return hit;
  const w = nb_window(V, X, Y);
  const s = cmap_add(V.pkr, X, Y);
  pocklist_copy(V.pkr_list, s, V.nbw_pk, w);
  return s;
}

// ---- the raised land (no banks) through a part ----

function raised_nb(V, x, y) {
  if (x < 0 || y < 0 || x >= WTW || y >= WTH) return 0;
  const X = Math.floor(x / CW);
  const Y = Math.floor(y / CH);
  return V.nbl_r[nb_land(V, X, Y) * CELL_TILES + (y - Y * CH) * CW + x - X * CW];
}

function l2_get(V, x, y) {
  if (x < 0 || y < 0 || x >= WTW || y >= WTH) return -1;
  const v = V.l2[y * WTW + x];
  return v >> 12 === V.l2_gen ? (v & 4095) - 1 : -1;
}

function l2_set(V, x, y, id) {
  V.l2[y * WTW + x] = V.l2_gen * 4096 + id + 1;
}

// One piece of the raised land from the lattice tile (sx, sy): its size, whether it grew past BANK_FLOOD and its box, in V.c_*.
function comp_flood(V, id, sx, sy) {
  const q = V.nbq;
  const b = id * 4;
  q[0] = sy * 8192 + sx;
  let n = 1;
  l2_set(V, sx, sy, id);
  V.c_n[id] = 0;
  V.c_big[id] = 0;
  V.c_box[b] = sx;
  V.c_box[b + 1] = sy;
  V.c_box[b + 2] = sx;
  V.c_box[b + 3] = sy;
  for (let h = 0; h < n && !V.c_big[id]; h++) {
    V.c_n[id]++;
    comp_box(V, b, q[h] & 8191, q[h] >> 13);
    if (n > BANK_FLOOD) {
      V.c_big[id] = 1;
      break;
    }
    n = comp_beside(V, id, q, n, q[h] & 8191, q[h] >> 13);
  }
}

function comp_box(V, b, x, y) {
  if (x < V.c_box[b]) V.c_box[b] = x;
  if (x > V.c_box[b + 2]) V.c_box[b + 2] = x;
  if (y < V.c_box[b + 1]) V.c_box[b + 1] = y;
  if (y > V.c_box[b + 3]) V.c_box[b + 3] = y;
}

// The raised tiles beside (x, y) not seen yet join piece id on the queue q at n; returns the new count.
function comp_beside(V, id, q, n0, x, y) {
  let n = n0;
  for (let d = 0; d < 4; d++) {
    const a = x + NB4X[d];
    const c = y + NB4Y[d];
    if (l2_get(V, a, c) >= 0 || !raised_nb(V, a, c)) continue;
    l2_set(V, a, c, id);
    q[n++] = c * 8192 + a;
  }
  return n;
}

// A way-up site of the no-bank windows stands on the piece id (one of its columns' tiles is the piece's).
function comp_has_way(V, id) {
  const b = id * 4;
  for (let Y = Math.floor(V.c_box[b + 1] / CH) - 1; Y <= Math.floor(V.c_box[b + 3] / CH) + 1; Y++) {
    for (let X = Math.floor(V.c_box[b] / CW) - 1; X <= Math.floor(V.c_box[b + 2] / CW) + 1; X++) {
      const s = nb_land(V, X, Y);
      for (let k = 0; k < V.nbl_sites.n[s]; k++) {
        const sx = V.nbl_sites.x[s * SITES_MAX + k];
        const sy = V.nbl_sites.y[s * SITES_MAX + k];
        if (l2_get(V, sx, sy) === id || l2_get(V, sx + 1, sy) === id) return true;
      }
    }
  }
  return false;
}

// The pieces of the raised no-bank land from the part's tiles on the 3 x 3 lattice, flooded into V.c_*; returns the count.
function comp_pieces(V, id) {
  let count = 0;
  const start = V.p_start[id];
  for (let t = 0; t < V.p_n[id]; t++) {
    const sx = V.log[start + t] & 8191;
    const sy = V.log[start + t] >> 13;
    if (sx % 3 || sy % 3 || !raised_nb(V, sx, sy) || l2_get(V, sx, sy) >= 0) continue;
    if (count >= COMPS_MAX) {
      V.over++;
      break;
    }
    comp_flood(V, count, sx, sy);
    count++;
  }
  return count;
}

export function nb_comp(V, id) {
  V.l2_gen++;
  const count = comp_pieces(V, id);
  let best = -1;
  for (let c = 0; c < count; c++) {
    if (V.c_big[c] || V.c_n[c] < FILL_UNDER + 30 || comp_has_way(V, c)) continue;
    if (best < 0 || V.c_n[c] > V.c_n[best]) best = c;
  }
  if (best < 0) return 0;
  V.comp[0] = V.c_n[best];
  for (let k = 0; k < 4; k++) V.comp[1 + k] = V.c_box[best * 4 + k];
  return 1;
}

