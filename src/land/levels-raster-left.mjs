// What the held sites, the jogs and the pockets leave at their edges (gen7/levels.mjs:635-669): a sliver, a pinch, a lone face, a short
// foot. A tile is flipped
// (never a held one) when that leaves fewer failing checks round it; at most 8 rounds.
import { raster_foot_room } from './levels-raster-pat.mjs';
import { raster_viol_at, raster_viol_box } from './levels-raster-viol.mjs';

const ROUNDS = 8;
const DX = [0, 1, -1, 0, 0, 1, -1, 1, -1];
const DY = [0, 0, 0, 1, -1, 1, -1, -1, 1];

// The tile at (a, b) may be edited: inside the raster's inner ring, not held, and not a tile the rule keeps low being raised.
function editable(r, W, H, lk, noRaise, a, b) {
  if (a < 1 || b < 1 || a >= W - 1 || b >= H - 1) return false;
  const i = b * W + a;
  return !(lk && lk[i]) && (r[i] || !noRaise[i]);
}

// The failing tile and its neighbours are the candidates: the first flip that lowers the count round it, in a fixed order.
function flip_one(r, W, H, fr, lk, noRaise, x, y) {
  for (let k = 0; k < 9; k++) {
    const a = x + DX[k];
    const b = y + DY[k];
    const i = b * W + a;
    if (!editable(r, W, H, lk, noRaise, a, b)) continue;
    const before = raster_viol_box(r, W, H, a, b, a, b, fr);
    r[i] = 1 - r[i];
    if (raster_viol_box(r, W, H, a, b, a, b, fr) < before) return true;
    r[i] = 1 - r[i];
  }
  return false;
}

// The tiles within 2 of (x, y) that may be edited: S.cs[0 .. S.csn).
function candidates(S, r, W, H, lk, noRaise, x, y) {
  S.csn = 0;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) if (editable(r, W, H, lk, noRaise, x + dx, y + dy)) S.cs[S.csn++] = (y + dy) * W + x + dx;
  }
}

// A lip with a raised tile too near below it (a short foot): the low tiles between are S.fill[0 .. S.fn), the raised tile is S.near (-1
// when none).
function foot_fill(S, r, W, fr, x, y) {
  S.fn = 0;
  S.near = -1;
  if (!r[y * W + x] || r[(y + 1) * W + x]) return;
  for (let k = 2; k <= raster_foot_room(fr); k++) {
    if (!r[(y + k) * W + x]) continue;
    for (let j = 1; j < k; j++) S.fill[S.fn++] = (y + j) * W + x;
    S.near = (y + k) * W + x;
    return;
  }
}

// The set S.tset[0 .. n) flipped and counted in the box bx, then put back; the best set so far is kept in S.pick. Returns whether the box
// fails nothing.
function try_set(S, r, W, H, fr, n) {
  const bx = S.bx6;
  for (let k = 0; k < n; k++) r[S.tset[k]] ^= 1;
  const v = raster_viol_box(r, W, H, bx[0], bx[1], bx[2], bx[3], fr);
  for (let k = 0; k < n; k++) r[S.tset[k]] ^= 1;
  if (v < S.best) {
    S.best = v;
    S.pick_n = n;
    for (let k = 0; k < n; k++) S.pick[k] = S.tset[k];
  }
  return v === 0;
}

function fill_free(S, lk, noRaise) {
  for (let k = 0; k < S.fn; k++) if ((lk && lk[S.fill[k]]) || noRaise[S.fill[k]]) return false;
  return true;
}

function try_pairs(S, r, W, H, fr) {
  for (let p = 0; p < S.csn; p++) {
    for (let q = p + 1; q < S.csn; q++) {
      S.tset[0] = S.cs[p];
      S.tset[1] = S.cs[q];
      if (try_set(S, r, W, H, fr, 2)) return true;
    }
  }
  return false;
}

function try_triples(S, r, W, H, fr) {
  for (let p = 0; p < S.csn; p++) {
    for (let q = p + 1; q < S.csn; q++) {
      for (let t = q + 1; t < S.csn; t++) {
        S.tset[0] = S.cs[p];
        S.tset[1] = S.cs[q];
        S.tset[2] = S.cs[t];
        if (try_set(S, r, W, H, fr, 3)) return true;
      }
    }
  }
  return false;
}

// None alone: two or three tiles flipped together within 2 tiles (a one-tile wall, a jog beside a held site): the set that leaves the
// fewest failing checks in the
// box round the tile, smallest and first in a fixed order; on a tie, kept only when it is fewer than before. Returns 1 when a set was kept.
function flip_sets(S, r, W, H, fr, lk, noRaise, x, y) {
  candidates(S, r, W, H, lk, noRaise, x, y);
  S.bx6[0] = x - 3;
  S.bx6[1] = y - 3;
  S.bx6[2] = x + 3;
  S.bx6[3] = y + 3;
  S.best = raster_viol_box(r, W, H, x - 3, y - 3, x + 3, y + 3, fr);
  S.pick_n = 0;
  foot_fill(S, r, W, fr, x, y);
  if (!try_foot(S, r, W, H, fr, lk, noRaise) && !try_pairs(S, r, W, H, fr)) try_triples(S, r, W, H, fr);
  for (let k = 0; k < S.pick_n; k++) r[S.pick[k]] ^= 1;
  return S.pick_n > 0 ? 1 : 0;
}

// A lip with a raised tile too near below it first has the low tiles between raised, whatever their number (what the foot-room pass P6
// does), when none is
// held or kept low; or the raised tile itself lowered. Returns whether one of them leaves the box with no failing check.
function try_foot(S, r, W, H, fr, lk, noRaise) {
  if (S.fn && fill_free(S, lk, noRaise)) {
    for (let k = 0; k < S.fn; k++) S.tset[k] = S.fill[k];
    if (try_set(S, r, W, H, fr, S.fn)) return true;
  }
  if (S.near < 0 || (lk && lk[S.near])) return false;
  S.tset[0] = S.near;
  return try_set(S, r, W, H, fr, 1);
}

// One tile that fails: a single flip, else a set of two or three; 1 when it was changed.
function left_tile(S, r, W, H, fr, lk, noRaise, x, y) {
  if (raster_viol_at(r, W, H, x, y, fr) === 0) return 0;
  if (flip_one(r, W, H, fr, lk, noRaise, x, y)) return 1;
  return flip_sets(S, r, W, H, fr, lk, noRaise, x, y);
}

// r is edited in place; returns the number of edits.
export function raster_fix_left(S, r, W, H, rule, lk, noRaise) {
  let fixed = 0;
  for (let round = 0; round < ROUNDS; round++) {
    let hit = 0;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) hit += left_tile(S, r, W, H, rule.faceRows, lk, noRaise, x, y);
    }
    fixed += hit;
    if (!hit) break;
  }
  return fixed;
}
