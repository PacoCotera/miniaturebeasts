// The parts of walkable ground that thicket cuts off (reference gen7/place.mjs lines 483-513 and 516: the first half of cutThicketGaps;
// docs/land-maker-port.md, job 5b): which tiles walk by the game's own relief rules, the walkable parts of a window labelled, and the
// questions the gap search asks of them.
// The record K (gates.mjs) holds, added here (land_gaps_arrays):
//   relief   the land record of relief.mjs for part_at: the window's raised tiles (a byte a tile, with a margin of face_rows + 3 tiles
//            that is never raised, as the reference's land answers outside the window) and the way-ups clipped to the window, a fixed
//            list of GAP_WAYUP_CAP rectangles (the unused ones empty), nwu_over counting the way-ups it had no room for
//   pass     (Uint8Array W * H) 1 on a tile that walks
//   ii       (Int32Array (W + 1) * (H + 1)) the integral image of the window's cliff, to count raised tiles over a box in one step
//   lab      (Int32Array W * H) the part a walking tile belongs to, -1 for none
//   c_n, c_x0, c_x1, c_y0, c_y1, c_edge, c_start   a part's tiles, its box, whether it touches the window's rim, and where its tiles
//            start in c_tiles (the parts' tiles in the order each was found); ncomps of them; c_order the parts by size, c_tmp its scratch
//   (the sort: the smallest first, then the upper, then the left one)
import { TV_WATER, TV_THICKET, TV_DEEP, TV_CLIFF } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { PART, part_at } from './relief.mjs';
import { num_sort } from './num.mjs';
import { GAP_MAX, GAP_SMALL, GAP_ANCHOR, GAP_WAYUP_CAP } from './gates-k.mjs';

const DX4 = Int8Array.of(1, -1, 0, 0);
const DY4 = Int8Array.of(0, 0, 1, -1);

export function land_parts_arrays(K, face_rows) {
  const n = K.W * K.H;
  const m = face_rows + 3;
  const lw = K.W + 2 * m;
  const wus = [];
  for (let i = 0; i < GAP_WAYUP_CAP; i++) wus.push({ x: 0, y: 0, w: 0, h: 0 });
  K.relief = {
    w: K.W, h: K.H, m, L: { m, w: lw, raised: new Uint8Array(lw * (K.H + 2 * m)) }, lw, terrain: null, cliffV: -1, wus,
    faceRows: face_rows, cache: null, cw: 0, ch: 0,
  };
  K.nwu_over = 0;
  K.pass = new Uint8Array(n);
  K.ii = new Int32Array((K.W + 1) * (K.H + 1));
  K.lab = new Int32Array(n);
  const cap = (n + 1) >> 1;   // the most parts of a window: a chequerboard
  K.c_n = new Int32Array(cap);
  K.c_start = new Int32Array(cap);
  K.c_x0 = new Int16Array(cap);
  K.c_x1 = new Int16Array(cap);
  K.c_y0 = new Int16Array(cap);
  K.c_y1 = new Int16Array(cap);
  K.c_edge = new Uint8Array(cap);
  K.c_tiles = new Int32Array(n);
  K.c_order = new Int32Array(cap);
  K.c_tmp = new Int32Array(cap);
  K.ncomps = 0;
}

// The relief's land of the window: the cliff tiles raised, the way-ups (world tiles, a record { n, x, y, w, h } of arrays) as
// rectangles in window tiles clipped to the window.
function relief_set(K, wayups) {
  const A = K.relief;
  const raised = A.L.raised;
  raised.fill(0);
  for (let y = 0; y < K.H; y++) {
    for (let x = 0; x < K.W; x++) {
      if (K.t[y * K.W + x] === TV_CLIFF) raised[(y + A.m) * A.lw + x + A.m] = 1;
    }
  }
  K.nwu_over += Math.max(0, wayups.n - GAP_WAYUP_CAP);
  for (let i = 0; i < GAP_WAYUP_CAP; i++) {
    const r = A.wus[i];
    r.w = 0;
    r.h = 0;
    if (i >= wayups.n) continue;
    const x0 = Math.max(wayups.x[i] - K.gx0, 0);
    const x1 = Math.min(wayups.x[i] - K.gx0 + wayups.w[i], K.W);
    const y0 = Math.max(wayups.y[i] - K.gy0, 0);
    const y1 = Math.min(wayups.y[i] - K.gy0 + wayups.h[i], K.H);
    if (x1 <= x0 || y1 <= y0) continue;
    r.x = x0;
    r.y = y0;
    r.w = x1 - x0;
    r.h = y1 - y0;
  }
}

// The integral image of the window's cliff: ii[(y + 1) * (W + 1) + x + 1] = the cliff tiles at or before (x, y).
function cliff_image(K) {
  const W1 = K.W + 1;
  K.ii.fill(0);
  for (let y = 0; y < K.H; y++) {
    let run = 0;
    for (let x = 0; x < K.W; x++) {
      run += K.t[y * K.W + x] === TV_CLIFF ? 1 : 0;
      K.ii[(y + 1) * W1 + x + 1] = K.ii[y * W1 + x + 1] + run;
    }
  }
}

// Raised tiles over the box xa .. xb - 1, ya .. yb - 1.
function raised_in(K, xa, ya, xb, yb) {
  const W1 = K.W + 1;
  return K.ii[yb * W1 + xb] - K.ii[ya * W1 + xb] - K.ii[yb * W1 + xa] + K.ii[ya * W1 + xa];
}

// Is there raised land within a column either side of the tile and faceRows + 1 rows above or 2 below? The ring, face and flank of a
// tile need it, so a tile with none there is none of them and part_at is not asked (the most of a meadow window).
function raised_near(K, x, y) {
  const up = K.relief.faceRows + 1;
  const xa = x > 1 ? x - 1 : 0;
  const xb = x + 2 < K.W ? x + 2 : K.W;
  const ya = y > up ? y - up : 0;
  const yb = y + 3 < K.H ? y + 3 : K.H;
  return raised_in(K, xa, ya, xb, yb) !== 0;
}

// Does the tile walk by the game's own rules (relief.mjs)? Water, deep water and thicket block, and so do a cliff's ring (lip), its face
// under it and its flank beside it; a way up walks.
function tile_walks(K, x, y) {
  const v = K.t[y * K.W + x];
  if (v === TV_WATER || v === TV_THICKET || v === TV_DEEP) return false;
  if (!raised_near(K, x, y)) return true;
  const p = part_at(K.relief, x, y);
  return p !== PART.RING && p !== PART.FACE && p !== PART.FLANK;
}

// Takes the unlabelled walking tiles beside tile s into the part id, whose tiles are c_tiles[at ..] (n of them). Returns the new n.
function part_grow(K, id, at, n, s) {
  for (let d = 0; d < 4; d++) {
    const a = (s % K.W) + DX4[d];
    const b = ((s / K.W) | 0) + DY4[d];
    if (a < 0 || b < 0 || a >= K.W || b >= K.H) continue;
    const m = b * K.W + a;
    if (K.pass[m] !== 0 && K.lab[m] < 0) {
      K.lab[m] = id;
      K.c_tiles[at + n++] = m;
    }
  }
  return n;
}

// The part of tile s: its tiles into c_tiles at `at`, its box and rim flag. Returns the tiles.
function label_part(K, s, id, at) {
  let n = 0;
  let x0 = K.W;
  let x1 = 0;
  let y0 = K.H;
  let y1 = 0;
  K.c_tiles[at + n++] = s;
  K.lab[s] = id;
  for (let h = 0; h < n; h++) {
    const x = K.c_tiles[at + h] % K.W;
    const y = (K.c_tiles[at + h] / K.W) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
    n = part_grow(K, id, at, n, K.c_tiles[at + h]);
  }
  K.c_n[id] = n;
  K.c_start[id] = at;
  K.c_x0[id] = x0;
  K.c_x1[id] = x1;
  K.c_y0[id] = y0;
  K.c_y1[id] = y1;
  K.c_edge[id] = x0 === 0 || y0 === 0 || x1 === K.W - 1 || y1 === K.H - 1 ? 1 : 0;
  return n;
}

function parts_before(a, b, K) {
  return K.c_n[a] - K.c_n[b] || K.c_y0[a] - K.c_y0[b] || K.c_x0[a] - K.c_x0[b];
}

// The walking tiles of the window, and its parts labelled in scan order. K.t, K.gx0 and K.gy0 are the window of the call.
export function land_parts_make(K, wayups) {
  relief_set(K, wayups);
  cliff_image(K);
  for (let y = 0; y < K.H; y++) {
    for (let x = 0; x < K.W; x++) K.pass[y * K.W + x] = tile_walks(K, x, y) ? 1 : 0;
  }
  K.lab.fill(-1);
  K.ncomps = 0;
  let at = 0;
  for (let s = 0; s < K.W * K.H; s++) {
    if (K.pass[s] === 0 || K.lab[s] >= 0) continue;
    at += label_part(K, s, K.ncomps, at);
    K.ncomps++;
  }
}

// The parts in the order the gaps are cut: the smallest first, the upper and the left on a tie.
export function land_parts_order(K) {
  for (let i = 0; i < K.ncomps; i++) K.c_order[i] = i;
  num_sort(K.c_order, K.ncomps, parts_before, K, K.c_tmp);
}

// Does the part's box and its reach lie within one cell round each cell it touches? (the window is two cells taller each side than
// wide: two cells either way, vertically)
function cells_ok(K, c) {
  const R = GAP_MAX + 3;
  const fx0 = K.gx0 + K.c_x0[c] - R;
  const fx1 = K.gx0 + K.c_x1[c] + R;
  const fy0 = K.gy0 + K.c_y0[c] - R;
  const fy1 = K.gy0 + K.c_y1[c] + R;
  for (let cx = Math.floor(fx0 / CW); cx <= Math.floor(fx1 / CW); cx++) {
    if (fx0 < (cx - 1) * CW || fx1 >= (cx + 2) * CW) return false;
  }
  for (let cy = Math.floor(fy0 / CH); cy <= Math.floor(fy1 / CH); cy++) {
    if (fy0 < (cy - 2) * CH || fy1 >= (cy + 3) * CH) return false;
  }
  return true;
}

// A part that goes on beyond what the window shows, or that is not a small pocket.
export function parts_anchor(K, c) {
  if (K.c_edge[c] !== 0) return true;
  return K.c_n[c] >= GAP_ANCHOR && !(K.c_n[c] <= GAP_SMALL && cells_ok(K, c));
}

// Is the part c a small pocket the gaps are cut for?
export function parts_pocket(K, c) {
  return K.c_edge[c] === 0 && K.c_n[c] <= GAP_SMALL && cells_ok(K, c) && !parts_anchor(K, c);
}

// Is tile k walkable ground of another part that the part c is to be joined to: an anchor, a larger part, or an equal one made later?
export function parts_target(K, k, c) {
  if (K.pass[k] === 0 || K.lab[k] === c) return false;
  const o = K.lab[k];
  return parts_anchor(K, o) || K.c_n[o] > K.c_n[c] || (K.c_n[o] === K.c_n[c] && o > c);
}
