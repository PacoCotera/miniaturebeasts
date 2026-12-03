// The pockets of a window (gen7/levels.mjs:1198-1277): walkable parts the window closes in that no way up reaches. Each shut part is
// handled
// only where every window that shows one of the cells it touches shows all of it (its footprint, its box and 6 tiles round, lies within one
// cell round each cell it touches): a one-tile top between two plateaus is made a channel, a small pit is filled and a small mesa
// lowered, a
// larger one filled where every window the seam compares shows it whole, else it takes a stair on one of its south faces, held straight
// (the
// next attempt over the window carries it).
//   pocket_one(V, w, id)    the shut part id of the components record V.C: edits w.r (the window's raster) and w.lk, and sets w.changed
//                           and w.again (a stair was added to the window's sites)
import { num_sort } from './num.mjs';
import { CW, CH } from './levels-k.mjs';
import { raster_foot_room } from './levels-raster-pat.mjs';
import { raster_viol_box } from './levels-raster-viol.mjs';
import { raster_blob_of } from './levels-raster-walk.mjs';
import { SITE_W, SITE_UP, FILL_UNDER, SITES_MAX, RUN_MAX } from './levels-window-k.mjs';
import { site_seen, site_raisable } from './levels-sites.mjs';

const NECK_MAX = 6;

// The box [x0, y0, x1, y1] of the part's tiles, in window tiles.
function comp_box(V, w, id, cb) {
  const C = V.C;
  cb[0] = 1e9;
  cb[1] = 1e9;
  cb[2] = -1;
  cb[3] = -1;
  for (let k = 0; k < C.n[id]; k++) {
    const i = C.tiles[C.start[id] + k];
    const x = i % w.W;
    const y = (i / w.W) | 0;
    if (x < cb[0]) cb[0] = x;
    if (x > cb[2]) cb[2] = x;
    if (y < cb[1]) cb[1] = y;
    if (y > cb[3]) cb[3] = y;
  }
}

// The footprint (the box and 6 tiles round) lies within one cell round each cell it touches.
function pocket_fits(w, cb) {
  const fx0 = w.gx0 + cb[0] - 6;
  const fx1 = w.gx0 + cb[2] + 6;
  const fy0 = w.gy0 + cb[1] - 6;
  const fy1 = w.gy0 + cb[3] + 6;
  for (let cx = Math.floor(fx0 / CW); cx <= Math.floor(fx1 / CW); cx++) if (fx0 < (cx - 1) * CW || fx1 >= (cx + 2) * CW) return false;
  for (let cy = Math.floor(fy0 / CH); cy <= Math.floor(fy1 / CH); cy++) if (fy0 < (cy - 1) * CH || fy1 >= (cy + 2) * CH) return false;
  return true;
}

// Low land with a raised tile within 2: a pocket the land made (else a lake's islet, the realm's own).
function pocket_near_cliff(V, w, id) {
  const C = V.C;
  for (let k = 0; k < C.n[id]; k++) {
    const i = C.tiles[C.start[id] + k];
    const x = i % w.W;
    const y = (i / w.W) | 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const a = x + dx;
        const b = y + dy;
        if (a >= 0 && b >= 0 && a < w.W && b < w.H && w.r[b * w.W + a]) return true;
      }
    }
  }
  return false;
}

// The tile beside i in direction d (east, west, south, north).
function beside(W, i, d) {
  return i + (d === 0 ? 1 : d === 1 ? -1 : d === 2 ? W : -W);
}

// The raised tiles beside tile i that are not marked yet go on the list w.tl at n; returns the new count.
function neck_beside(w, i, n) {
  for (let d = 0; d < 4; d++) {
    const m = beside(w.W, i, d);
    if (m < 0 || m >= w.W * w.H || !w.r[m] || w.mark[m]) continue;
    if (n >= w.tl.length) break;
    w.mark[m] = 1;
    w.tl[n++] = m;
  }
  return n;
}

// The part's tiles in w.tl and the raised tiles beside them (4-neighbours), each once: the tiles of a neck; returns the count.
function neck_tiles(V, w, id) {
  const C = V.C;
  let n = 0;
  for (let k = 0; k < C.n[id]; k++) {
    w.mark[C.tiles[C.start[id] + k]] = 1;
    w.tl[n++] = C.tiles[C.start[id] + k];
  }
  for (let k = 0; k < C.n[id]; k++) n = neck_beside(w, C.tiles[C.start[id] + k], n);
  return n;
}

// A tile off the held tiles and 3 tiles from the rim.
function neck_clear(w, i) {
  const x = i % w.W;
  const y = (i / w.W) | 0;
  return !w.lk[i] && x >= 3 && y >= 3 && x < w.W - 3 && y < w.H - 3;
}

// A tile beside low land that is not part of the neck.
function neck_touches(w, i) {
  let touches = false;
  for (let d = 0; d < 4; d++) {
    const m = beside(w.W, i, d);
    if (!w.r[m] && !w.mark[m]) touches = true;
  }
  return touches;
}

// A neck tile is clear of the held tiles and 3 tiles from the rim, and every tile that is not the part's touches low land.
function neck_ok(V, w, id, n) {
  for (let k = 0; k < n; k++) if (!neck_clear(w, w.tl[k])) return false;
  for (let k = 0; k < n; k++) if (V.C.lab[w.tl[k]] !== id && !neck_touches(w, w.tl[k])) return false;
  return true;
}

// A one-tile top where two plateaus meet at a corner: it and the raised tiles beside it become low, held low, so the two plateaus part
// with a
// channel between them; only where it leaves no shape check failing that did not fail before. Returns 1 when made.
function pocket_neck(V, w, id) {
  const n = neck_tiles(V, w, id);
  let done = 0;
  if (neck_ok(V, w, id, n)) done = neck_cut(V, w, n);
  for (let k = 0; k < n; k++) w.mark[w.tl[k]] = 0;
  return done;
}

function neck_cut(V, w, n) {
  const W = w.W;
  let x0 = w.W;
  let y0 = w.H;
  let x1 = -1;
  let y1 = -1;
  for (let k = 0; k < n; k++) {
    const x = w.tl[k] % W;
    const y = (w.tl[k] / W) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const fr = V.rule.faceRows;
  const before = raster_viol_box(w.r, W, w.H, x0, y0, x1, y1, fr);
  for (let k = 0; k < n; k++) w.r[w.tl[k]] = 0;
  if (raster_viol_box(w.r, W, w.H, x0, y0, x1, y1, fr) > before) {
    for (let k = 0; k < n; k++) w.r[w.tl[k]] = 1;
    return 0;
  }
  for (let k = 0; k < n; k++) w.lk[w.tl[k]] = 2;
  w.changed = 1;
  return 1;
}

// The box the blob of a raised part may lie in lies within the cells it touches and one round them, clear of every such window's rim.
function blob_box_ok(w, cb, box) {
  const lo0 = (Math.floor((w.gx0 + cb[0]) / CW) - 1) * CW - w.gx0 + 4;
  const lo1 = (Math.floor((w.gy0 + cb[1]) / CH) - 1) * CH - w.gy0 + 4;
  const hi0 = (Math.floor((w.gx0 + cb[2]) / CW) + 2) * CW - 1 - w.gx0 - 4;
  const hi1 = (Math.floor((w.gy0 + cb[3]) / CH) + 2) * CH - 1 - w.gy0 - 4;
  return box[0] >= lo0 && box[1] >= lo1 && box[2] <= hi0 && box[3] <= hi1;
}

// The blob of the raised part (within 10 tiles of it), in w.blob; its size, or -1.
function blob_raised(V, w, id, cb, limit) {
  const box = V.bbox;
  box[0] = cb[0] - 10;
  box[1] = cb[1] - 10;
  box[2] = cb[2] + 10;
  box[3] = cb[3] + 10;
  if (!blob_box_ok(w, cb, box)) return -1;
  const C = V.C;
  const n = raster_blob_of(V.S, w.r, w.W, w.H, C.tiles.subarray(C.start[id], C.start[id] + C.n[id]), C.n[id], 1, limit, null, box);
  for (let k = 0; k < n; k++) w.blob[k] = V.S.q[k];
  return n;
}

// A pit: the part and the low tiles in its 3 x 3, in w.blob; the size.
function blob_pit(V, w, id) {
  const C = V.C;
  const W = w.W;
  let n = 0;
  for (let k = 0; k < C.n[id]; k++) {
    const i = C.tiles[C.start[id] + k];
    w.mark[i] = 1;
    w.blob[n++] = i;
  }
  for (let k = 0; k < C.n[id]; k++) {
    const i = C.tiles[C.start[id] + k];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const m = i + dy * W + dx;
        if (m >= 0 && m < W * w.H && !w.r[m] && !w.mark[m]) {
          w.mark[m] = 1;
          w.blob[n++] = m;
        }
      }
    }
  }
  for (let k = 0; k < n; k++) w.mark[w.blob[k]] = 0;
  return n;
}

// Some tile of the blob is held (noRaise, a water block) or on the window's edge (edge only, when raised is set: the raised blob).
function blob_blocked(w, n, edgeOnly) {
  for (let k = 0; k < n; k++) {
    const i = w.blob[k];
    if (w.edge[i] || (!edgeOnly && (w.noRaise[i] || w.wblock[i]))) return true;
  }
  return false;
}

function blob_free(w, n) {
  for (let k = 0; k < n; k++) if (w.lk[w.blob[k]]) return false;
  return true;
}

function blob_fill(w, n, raised) {
  for (let k = 0; k < n; k++) w.r[w.blob[k]] = raised ? 0 : 1;
  w.changed = 1;
}

// A pit is filled, a mesa lowered (under 60 tiles).
function pocket_fill_small(V, w, id, raised, cb) {
  const n = raised ? blob_raised(V, w, id, cb, 400) : blob_pit(V, w, id);
  if (n < 0 || (!raised && blob_blocked(w, n, false)) || !blob_free(w, n)) return 0;
  blob_fill(w, n, raised);
  return 1;
}

// The box of the blob in window tiles, in V.eb.
function blob_box(w, n, out) {
  out[0] = w.W;
  out[1] = w.H;
  out[2] = -1;
  out[3] = -1;
  for (let k = 0; k < n; k++) {
    const x = w.blob[k] % w.W;
    const y = (w.blob[k] / w.W) | 0;
    out[0] = Math.min(out[0], x);
    out[2] = Math.max(out[2], x);
    out[1] = Math.min(out[1], y);
    out[3] = Math.max(out[3], y);
  }
}

// A closed part of 60 to FILL_UNDER walkable tiles is filled to its neighbours' level where every window the seam compares on the cells the
// fill sets sees it whole.
function pocket_fill_mid(V, w, id, raised, cb) {
  let n = raised ? blob_raised(V, w, id, cb, 1200) : blob_pit(V, w, id);
  if (n >= 0 && (raised ? blob_blocked(w, n, true) : blob_blocked(w, n, false))) n = -1;
  if (n < 0) return 0;
  blob_box(w, n, V.eb);
  if (!blob_free(w, n) || !site_seen(w.gx0, w.gy0, V.rule.window, cb, V.eb)) return 0;
  blob_fill(w, n, raised);
  return 1;
}

// ---- a stair on a south face ----

function run_cmp(a, b, w) {
  return w.run_n[b] - w.run_n[a] || w.run_y[a] - w.run_y[b] || w.run_x0[a] - w.run_x0[b];
}

// The runs of south lip tiles of the part (raised: the tile above is the part's; low: the tile faceRows + 1 down is), longest first.
function run_on(V, w, id, raised, x, y) {
  const W = w.W;
  if (x >= W - 1 || w.r[y * W + x] !== 1 || w.r[(y + 1) * W + x] !== 0) return false;
  return V.C.lab[(raised ? y - 1 : y + V.rule.faceRows + 1) * W + x] === id;
}

// A run of n tiles from `from` on row y is kept at count; returns the new count.
function run_keep(V, w, count, from, n, y) {
  if (count >= RUN_MAX) {
    V.over++;
    return count;
  }
  w.run_x0[count] = from;
  w.run_n[count] = n;
  w.run_y[count] = y;
  return count + 1;
}

function pocket_runs(V, w, id, raised) {
  const foot = raster_foot_room(V.rule.faceRows);
  let count = 0;
  for (let y = 4; y < w.H - foot - 2; y++) {
    let n = 0;
    let from = 0;
    for (let x = 1; x <= w.W - 1; x++) {
      if (run_on(V, w, id, raised, x, y)) {
        if (!n) from = x;
        n++;
      } else if (n) {
        count = run_keep(V, w, count, from, n, y);
        n = 0;
      }
    }
  }
  for (let i = 0; i < count; i++) w.run_idx[i] = i;
  num_sort(w.run_idx, count, run_cmp, w, w.run_tmp);
  return count;
}

// A site at (lx, ly) in window tiles clashes with a site already held (within SITE_W + 2 columns and the rows between).
function site_clash(V, w, lx, ly) {
  const foot = raster_foot_room(V.rule.faceRows);
  for (let k = 0; k < w.s_n; k++) {
    if (Math.abs(w.s_lx[k] - lx) < SITE_W + 2 && w.s_ly[k] - SITE_UP - 2 < ly + foot + 2 &&
        ly - SITE_UP - 2 < w.s_ly[k] + foot + 2) return true;
  }
  return false;
}

// The stair on the first run (longest first) whose site is raisable, seen whole by every window the seam compares, and clear of the others.
function pocket_stair(V, w, id, raised, cb) {
  const foot = raster_foot_room(V.rule.faceRows);
  const n = pocket_runs(V, w, id, raised);
  for (let k = 0; k < n; k++) {
    const run = w.run_idx[k];
    const y = w.run_y[run];
    const lx = w.run_x0[run] + ((w.run_n[run] - 2) >> 1) - 2;
    if (lx < 1 || lx + 6 >= w.W || !site_raisable(w.noRaise, w.W, lx, y)) continue;
    V.eb[0] = lx;
    V.eb[1] = y - SITE_UP;
    V.eb[2] = lx + SITE_W - 1;
    V.eb[3] = y + foot;
    if (!site_seen(w.gx0, w.gy0, V.rule.window, cb, V.eb) || site_clash(V, w, lx, y)) continue;
    if (w.s_n >= SITES_MAX) {
      V.over++;
      return 0;
    }
    w.s_lx[w.s_n] = lx;
    w.s_ly[w.s_n] = y;
    w.s_flag[w.s_n] = 0;
    w.s_n++;
    w.again = 1;
    return 1;
  }
  return 0;
}

// The part is cut, filled small or filled mid (it fits the window's seam): 1 when one of them was done.
function pocket_filled(V, w, id, raised, cb) {
  const n = V.C.n[id];
  if (raised && n < NECK_MAX && pocket_neck(V, w, id)) return 1;
  if (n < 60) return pocket_fill_small(V, w, id, raised, cb) ? 1 : 0;
  if (n < FILL_UNDER) return pocket_fill_mid(V, w, id, raised, cb) ? 1 : 0;
  return 0;
}

// One shut part of the window.
export function pocket_one(V, w, id) {
  const n = V.C.n[id];
  const raised = w.r[V.C.tiles[V.C.start[id]]] === 1;
  const cb = w.cb;
  comp_box(V, w, id, cb);
  const fits = pocket_fits(w, cb);
  if (!raised && !pocket_near_cliff(V, w, id)) return;
  if (fits && pocket_filled(V, w, id, raised, cb)) return;
  if (w.attempt < 2 && (n >= 6 || !raised)) pocket_stair(V, w, id, raised, cb);
}
