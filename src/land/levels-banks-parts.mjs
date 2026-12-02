// The raised parts of the terraced field, flooded whole (gen7/levels.mjs:862-980: partAt, partRuns, partHasStair; TileLab).
// A part is the 4-connected raised land of the field (rfAt), found from any of its tiles, so every window that shows it holds the same
// part.
// The reference keeps the labels of the tiles in a Map per cell and the parts in a list; here the labels are one array over the realm's
// tiles (the part's number + 1) and a log of the labelled tiles in the order they were labelled: the tiles of a part are one run of the log
// (a flood labels one part at a time), and the log is what a clear walks. A part is its number; its box and size are tables.
//   banks_arrays(V)           the tables
//   banks_clear(V)            every label and part forgotten (the reference's lab.clear(), parts.length = 0)
//   bank_part_at(V, gx, gy)   the part holding the tile (flooded now if new), or -1 where the field is low
//   bank_runs(V, id)          the part's south faces into V.run_*: runs of lip tiles, longest first, then row, then column; returns the
//   count
//   bank_has_stair(V, id)     a realm stair's site stands on the part
import { num_sort } from './num.mjs';
import { CW, CH, WTW, WTH } from './levels-k.mjs';
import { SITE_UP, SITE_W, NB4X, NB4Y, BANK_FLOOD, LOG_MAX, PARTS_MAX, RUN_MAX } from './levels-window-k.mjs';
import { field_at } from './levels-window-field.mjs';
import { site_of } from './levels-sites.mjs';

export function banks_arrays(V) {
  Object.assign(V, {
    lab: new Int32Array(WTW * WTH), log: new Int32Array(LOG_MAX), log_n: 0, log_peak: 0, parts_n: 0,
    p_start: new Int32Array(PARTS_MAX), p_n: new Int32Array(PARTS_MAX), p_big: new Uint8Array(PARTS_MAX),
    p_x0: new Int32Array(PARTS_MAX), p_y0: new Int32Array(PARTS_MAX), p_x1: new Int32Array(PARTS_MAX), p_y1: new Int32Array(PARTS_MAX),
    p_bank: new Uint8Array(PARTS_MAX), p_bx0: new Int32Array(PARTS_MAX), p_blip: new Int32Array(PARTS_MAX), p_bn: new Int32Array(PARTS_MAX),
    p_bloose: new Uint8Array(PARTS_MAX),
    run_x0: new Int32Array(RUN_MAX), run_n: new Int32Array(RUN_MAX), run_y: new Int32Array(RUN_MAX), run_idx: new Int32Array(RUN_MAX),
    run_tmp: new Int32Array(RUN_MAX),
  });
}

export function banks_clear(V) {
  for (let i = 0; i < V.log_n; i++) V.lab[(V.log[i] >> 13) * WTW + (V.log[i] & 8191)] = 0;
  V.log_n = 0;
  V.parts_n = 0;
}

// The part holding the tile, or -1 (the reference's undefined).
export function lab_get(V, x, y) {
  if (x < 0 || y < 0 || x >= WTW || y >= WTH) return -1;
  return V.lab[y * WTW + x] - 1;
}

function lab_set(V, x, y, id) {
  V.lab[y * WTW + x] = id + 1;
  if (V.log_n < LOG_MAX) V.log[V.log_n] = y * 8192 + x;
  else V.over++;
  V.log_n++;
  if (V.log_n > V.log_peak) V.log_peak = V.log_n;
}

function part_open(V, gx, gy) {
  const id = V.parts_n++;
  V.p_start[id] = V.log_n;
  V.p_big[id] = 0;
  V.p_bank[id] = 0;
  V.p_x0[id] = gx;
  V.p_y0[id] = gy;
  V.p_x1[id] = gx;
  V.p_y1[id] = gy;
  lab_set(V, gx, gy, id);
  return id;
}

// The part holding the raised tile (gx, gy), flooded whole; `big` past BANK_FLOOD tiles (or meeting one).
export function bank_part_at(V, gx, gy) {
  const got = lab_get(V, gx, gy);
  if (got >= 0) return got;
  if (!field_at(V, gx, gy)) return -1;
  const id = part_open(V, gx, gy);
  const start = V.p_start[id];
  for (let h = 0; start + h < V.log_n; h++) {
    part_box(V, id, V.log[start + h] & 8191, V.log[start + h] >> 13);
    if (V.log_n - start > BANK_FLOOD) {
      V.p_big[id] = 1;
      break;
    }
    part_beside(V, id, V.log[start + h] & 8191, V.log[start + h] >> 13);
    if (V.p_big[id]) break;
  }
  V.p_n[id] = V.log_n - start;
  return id;
}

function part_box(V, id, x, y) {
  if (x < V.p_x0[id]) V.p_x0[id] = x;
  if (x > V.p_x1[id]) V.p_x1[id] = x;
  if (y < V.p_y0[id]) V.p_y0[id] = y;
  if (y > V.p_y1[id]) V.p_y1[id] = y;
}

// The raised tiles beside (x, y) are labelled the part's; one that is another part's that is big makes this one big.
function part_beside(V, id, x, y) {
  for (let d = 0; d < 4; d++) {
    const a = x + NB4X[d];
    const b = y + NB4Y[d];
    if (!field_at(V, a, b)) continue;
    const l = lab_get(V, a, b);
    if (l < 0) lab_set(V, a, b, id);
    else if (l !== id && V.p_big[l]) V.p_big[id] = 1;
  }
}

function run_cmp(a, b, V) {
  return V.run_n[b] - V.run_n[a] || V.run_y[a] - V.run_y[b] || V.run_x0[a] - V.run_x0[b];
}

// The south faces of the part: runs of lip tiles (the tile under is low, the tile above is in the part) in the box, row by row.
function lip_on(V, id, x, y) {
  return x <= V.p_x1[id] && lab_get(V, x, y) === id && !field_at(V, x, y + 1) && field_at(V, x, y - 1);
}

// A run of len tiles from `from` on row y is kept at n; returns the new count.
function brun_keep(V, n, from, len, y) {
  if (n >= RUN_MAX) {
    V.over++;
    return n;
  }
  V.run_x0[n] = from;
  V.run_n[n] = len;
  V.run_y[n] = y;
  return n + 1;
}

export function bank_runs(V, id) {
  let n = 0;
  for (let y = V.p_y0[id]; y <= V.p_y1[id]; y++) {
    let from = 0;
    let len = 0;
    for (let x = V.p_x0[id]; x <= V.p_x1[id] + 1; x++) {
      if (lip_on(V, id, x, y)) {
        if (!len) from = x;
        len++;
      } else if (len) {
        n = brun_keep(V, n, from, len, y);
        len = 0;
      }
    }
  }
  for (let i = 0; i < n; i++) V.run_idx[i] = i;
  num_sort(V.run_idx, n, run_cmp, V, V.run_tmp);
  return n;
}

// A realm stair's site stands on the part: a tile of the site's raised rows is the part's.
export function bank_has_stair(V, id) {
  const X0 = Math.floor(V.p_x0[id] / CW) - 1;
  const X1 = Math.floor(V.p_x1[id] / CW) + 1;
  const Y0 = Math.floor(V.p_y0[id] / CH) - 1;
  const Y1 = Math.floor(V.p_y1[id] / CH) + 1;
  for (let i = 0; i < V.st_n; i++) {
    if (V.st_x[i] < X0 || V.st_x[i] > X1 || V.st_y[i] < Y0 || V.st_y[i] > Y1) continue;
    site_of(V, i);
    if (!V.st_ok[i]) continue;
    for (let y = V.st_lip[i] - SITE_UP; y <= V.st_lip[i]; y++) {
      for (let x = V.st_x0[i]; x < V.st_x0[i] + SITE_W; x++) if (lab_get(V, x, y) === id) return true;
    }
  }
  return false;
}
