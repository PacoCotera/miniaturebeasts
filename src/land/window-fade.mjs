// A window's fade (reference gen7/place.mjs lines 896-912: the closure `fade`). A trail keeps 0 or 2+ tiles from a cliff, a lip or water,
// never 1 (the one-tile strip of grass is
// no 2 x 2 block): where it could not (a narrow place), the path fades out: the path beside a lone grass tile is given up to grass, and the
// path left in no 2 x 2 block of its
// own with it, until none is left to give up; the walk stays (grass walks).
//   land_win_fade(win, gated)   rounds (24 at most) of: the lone grass tiles (in no 2 x 2 block of grass), a one-tile strip of them between
//   two paths joined to the paths (inside
//                               a lane only, or beside a cell edge, where two places' own drawings meet), the path beside a lone tile given
//                               up, the path in no 2 x 2 block
//                               of its own given up, then the settling. The path at a cell edge a trail crosses by stays (the pinch rule:
//                               it fades inside the place, never at the
//                               edge); gated: a gate's path (win.K.gate) is kept
import { TV_PATH, TV_GRASS } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_win_settle } from './window-settle.mjs';
import { FADE_ROUNDS } from './window-k.mjs';

// 1 when the 2 x 2 block with its north-west tile at (a, b) is all the terrain v.
function block_is(t, W, a, b, v) {
  const k = b * W + a;
  return t[k] === v && t[k + 1] === v && t[k + W] === v && t[k + W + 1] === v;
}

// 1 when the tile (x, y) lies in a 2 x 2 block of the terrain v.
function in_block(t, W, x, y, v) {
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) if (block_is(t, W, x + ox, y + oy, v)) return true;
  }
  return false;
}

// The path tiles either side of a place edge that the trail crosses by (path on both sides along the crossing line).
function at_edge(win, j) {
  const t = win.t;
  const mx = (win.gx0 + (j % win.W)) % CW;
  const my = (win.gy0 + ((j / win.W) | 0)) % CH;
  if ((mx === CW - 1 || mx === 0) && t[j - 1] === TV_PATH && t[j + 1] === TV_PATH) return true;
  return (my === CH - 1 || my === 0) && t[j - win.W] === TV_PATH && t[j + win.W] === TV_PATH;
}

// 1 when the tile is within 1 of a cell's edge, where two places' own drawings meet.
function edge_side(win, k) {
  const mx = (win.gx0 + (k % win.W)) % CW;
  const my = (win.gy0 + ((k / win.W) | 0)) % CH;
  return mx <= 1 || mx >= CW - 2 || my <= 1 || my >= CH - 2;
}

// The lone grass tiles (in no 2 x 2 block of grass), in scan order, into win.list; answers their count.
function lone_tiles(win) {
  const { t, W, H } = win;
  let n = 0;
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) if (t[y * W + x] === TV_GRASS && !in_block(t, W, x, y, TV_GRASS)) win.list[n++] = y * W + x;
  }
  return n;
}

// 1 when the tile k would sit in a 2 x 2 block of path, counting the strip's own tiles (win.pend) as path.
function joins(win, k) {
  const { t, W, pend } = win;
  for (let b = -1; b <= 0; b++) {
    for (let a = -1; a <= 0; a++) if (block_joins(t, pend, k, k + b * W + a, W)) return true;
  }
  return false;
}

function block_joins(t, pend, k, o, W) {
  return path_or(t, pend, k, o) && path_or(t, pend, k, o + 1) && path_or(t, pend, k, o + W) && path_or(t, pend, k, o + W + 1);
}

function path_or(t, pend, k, i) {
  return i === k || t[i] === TV_PATH || pend[i] === 1;
}

// The lone tiles with path on two opposite sides, into win.list2 and marked in win.pend; answers their count (a strip two tiles long, side
// by side, fills as a pair).
function strip_tiles(win, nl) {
  const { t, W } = win;
  win.pend.fill(0);
  let n = 0;
  for (let q = 0; q < nl; q++) {
    const k = win.list[q];
    if ((t[k - 1] === TV_PATH && t[k + 1] === TV_PATH) || (t[k - W] === TV_PATH && t[k + W] === TV_PATH)) win.list2[n++] = k;
  }
  for (let q = 0; q < n; q++) win.pend[win.list2[q]] = 1;
  return n;
}

// A one-tile strip between two paths joins them, inside a lane only or beside a cell edge; answers the tiles changed.
function strip_join(win, ns) {
  let n = 0;
  for (let q = 0; q < ns; q++) {
    const k = win.list2[q];
    if ((win.lane[k] || edge_side(win, k)) && joins(win, k)) {
      win.t[k] = TV_PATH;
      n++;
    }
  }
  return n;
}

// The path beside the lone grass tile k (the 3 x 3 round it) given up to grass, but a gate's and the path at
// an edge; answers the tiles changed.
function lone_give(win, k, gated) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const j = k + dy * win.W + dx;
      if (win.t[j] !== TV_PATH || (gated && win.K.gate[j]) || at_edge(win, j)) continue;
      win.t[j] = TV_GRASS;
      n++;
    }
  }
  return n;
}

// The path in no 2 x 2 block of path of its own given up (but at an edge); answers the tiles changed.
function lone_path(win) {
  const { t, W, H } = win;
  let n = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (t[y * W + x] !== TV_PATH || in_block(t, W, x, y, TV_PATH) || at_edge(win, y * W + x)) continue;
      t[y * W + x] = TV_GRASS;
      n++;
    }
  }
  return n;
}

// One round: answers the tiles changed.
function fade_round(win, gated) {
  const nl = lone_tiles(win);
  const ns = strip_tiles(win, nl);
  let n = strip_join(win, ns);
  for (let q = 0; q < nl; q++) if (win.t[win.list[q]] === TV_GRASS) n += lone_give(win, win.list[q], gated);
  return n + lone_path(win);
}

export function land_win_fade(win, gated) {
  for (let round = 0; round < FADE_ROUNDS; round++) {
    if (!fade_round(win, gated)) break;
    land_win_settle(win, gated);
  }
}
