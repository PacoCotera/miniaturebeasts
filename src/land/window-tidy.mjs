// A window's tidy of the streams (reference gen7/place.mjs lines 967-999: the closure `tidyStreams`). Near a stream's water or a ford
// (within 2 tiles) a tile in no 2 x 2 block of its
// own (one that the land rule's two shapes of a lone tile do not allow) is given the terrain most of its four neighbours have, or, with one
// of its own terrain beside it, the two
// together, when that leaves every block of the window legal: the cliff, the path, the deep water and the bridge stay. A stream's water
// that a place edge holds is dried only
// where the water beside it stays one run; a ford sits across running water: the stream's water beside a ford (within 1 tile, in line with
// it) is never dried in the first 6
// passes (a tile still lone after them is tidied as before: 3 more passes).
//   land_win_tidy(win)   up to 9 passes
import { land_block_ok, land_lone_plain, TV_WATER, TV_CLIFF, TV_PATH, TV_DEEP, TV_BRIDGE, TV_FORD } from './terrain-k.mjs';
import { land_win_tile } from './window-trails.mjs';
import { TIDY_PASSES, TIDY_GUARD_PASSES, TIDY_BAND } from './window-k.mjs';

// 1 when the terrain is water or ford.
function wet(v) {
  return v === TV_WATER || v === TV_FORD;
}

// 1 when the terrain stays through the tidy.
function fixed(v) {
  return v === TV_CLIFF || v === TV_PATH || v === TV_DEEP || v === TV_BRIDGE;
}

// 1 when the tile k is in no 2 x 2 block of its own terrain inside the window.
function lone_at(win, k) {
  const W = win.W;
  const x = k % W;
  const y = (k / W) | 0;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      if (block_inside(win, x + ox, y + oy) && block_same(win, (y + oy) * W + x + ox, win.t[k])) return false;
    }
  }
  return true;
}

// 1 when the 2 x 2 block with its north-west tile at (a, b) lies inside the window.
function block_inside(win, a, b) {
  return a >= 0 && b >= 0 && a + 1 < win.W && b + 1 < win.H;
}

// 1 when the block with its north-west tile j is all the terrain v.
function block_same(win, j, v) {
  const { t, W } = win;
  return t[j] === v && t[j + 1] === v && t[j + W] === v && t[j + W + 1] === v;
}

// 1 when every 2 x 2 block of the window round the tile k is legal.
export function land_win_blocks_ok(win, k) {
  const { t, W, H } = win;
  const x = k % W;
  const y = (k / W) | 0;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      const a = x + ox;
      const b = y + oy;
      if (a < 0 || b < 0 || a + 1 >= W || b + 1 >= H) continue;
      const j = b * W + a;
      win.vals[0] = t[j];
      win.vals[1] = t[j + 1];
      win.vals[2] = t[j + W];
      win.vals[3] = t[j + W + 1];
      if (!land_block_ok(win.vals, 4)) return false;
    }
  }
  return true;
}

function inner(win, k) {
  const x = k % win.W;
  const y = (k / win.W) | 0;
  return x >= 1 && y >= 1 && x < win.W - 1 && y < win.H - 1;
}

// The wet tiles beside k are one run round it (k drying cuts nothing): the 8 tiles round k, clockwise from the north, in runs of wet tiles
// that have an orthogonal tile.
function joined(win, k) {
  let runs = 0;
  let all = true;
  for (let i = 0; i < 8; i++) {
    if (!ring_wet(win, k, i)) all = false;
    if (!ring_wet(win, k, i) || ring_wet(win, k, (i + 7) % 8)) continue;
    let orth = false;
    for (let j = i; j < i + 8 && ring_wet(win, k, j % 8); j++) if (j % 2 === 0) orth = true;
    if (orth) runs++;
  }
  return runs <= 1 || all;
}

// 1 when the i-th tile of the ring round k is wet.
function ring_wet(win, k, i) {
  return wet(land_win_tile(win, k + win.ring[i]));
}

// 1 when the tidy of the tile k to u is refused: a stream's water a place edge holds that would dry where it is not one run, or (while the
// guard holds) the water by a ford.
function refused(win, k, v, u) {
  if (!inner(win, k)) return true;
  if (win.hold[k] && wet(v) && !wet(u) && !joined(win, k)) return true;
  return win.td.guard && v === TV_WATER && !wet(u) && ford_guarded(win, k);
}

// 1 when the tile k is a stream's water a ford sits across.
function ford_guarded(win, k) {
  return win.nearford[k] === 1 && win.t[k] === TV_WATER && win.mask[k] === 1;
}

// 1 when the tile k, set to another terrain, is no lone tile (or a lone tile the land rule allows) and its blocks are legal.
function kept(win, k) {
  return (!lone_at(win, k) || land_lone_plain(win.t, win.W, k)) && land_win_blocks_ok(win, k);
}

// The tile ka (and kb, with kb >= 0) set from v to u: kept when legal, else put back; answers 1 when kept.
function try_tidy(win, ka, kb, v, u) {
  if (refused(win, ka, v, u) || (kb >= 0 && refused(win, kb, v, u))) return false;
  win.t[ka] = u;
  if (kb >= 0) win.t[kb] = u;
  if (kept(win, ka) && (kb < 0 || kept(win, kb))) return true;
  win.t[ka] = v;
  if (kb >= 0) win.t[kb] = v;
  return false;
}

// The terrains round the tile k that are not v or fixed, the most common first, the lesser terrain first of equals, into win.td.ord;
// answers their count.
function neighbour_order(win, k, v) {
  const td = win.td;
  let n = 0;
  for (let d = 0; d < 4; d++) {
    const u = win.t[k + td.side[d]];
    if (u === v || fixed(u)) continue;
    let at = 0;
    while (at < n && td.ord[at] !== u) at++;
    if (at === n) {
      td.ord[n] = u;
      td.cnt[n++] = 0;
    }
    td.cnt[at]++;
  }
  return n_sort(td, n);
}

// The order sorted by count, larger first, then terrain, lesser first (the terrains are distinct: an insertion sort); answers n.
function n_sort(td, n) {
  for (let i = 1; i < n; i++) {
    const u = td.ord[i];
    const c = td.cnt[i];
    let j = i;
    while (j > 0 && (td.cnt[j - 1] < c || (td.cnt[j - 1] === c && td.ord[j - 1] > u))) {
      td.ord[j] = td.ord[j - 1];
      td.cnt[j] = td.cnt[j - 1];
      j--;
    }
    td.ord[j] = u;
    td.cnt[j] = c;
  }
  return n;
}

// 1 when some terrain of the order tidies the tile ka (with kb).
function some_order(win, ka, kb, v, n) {
  for (let i = 0; i < n; i++) if (try_tidy(win, ka, kb, v, win.td.ord[i])) return true;
  return false;
}

// The tile k tidied alone, else with the tile beside it of its own terrain; answers 1 when changed.
function tidy_tile(win, k, v) {
  const n = neighbour_order(win, k, v);
  if (some_order(win, k, -1, v, n)) return 1;
  for (let d = 0; d < 4; d++) {
    const j = k + win.td.side[d];
    if (win.t[j] === v && win.band[j] && some_order(win, k, j, v, n)) return 1;
  }
  return 0;
}

// One pass over the window; answers the tiles tidied.
function tidy_pass(win) {
  const { t, W, H } = win;
  let n = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      if (!win.band[k] || fixed(t[k]) || !lone_at(win, k) || land_lone_plain(t, W, k)) continue;
      n += tidy_tile(win, k, t[k]);
    }
  }
  return n;
}

// The band: 1 within 2 tiles of a stream's water or a ford.
function band_make(win) {
  const { W, H } = win;
  win.band.fill(0);
  for (let k = 0; k < W * H; k++) {
    if (!win.mask[k] && win.t[k] !== TV_FORD) continue;
    const x0 = k % W;
    const y0 = (k / W) | 0;
    for (let dy = -TIDY_BAND; dy <= TIDY_BAND; dy++) {
      for (let dx = -TIDY_BAND; dx <= TIDY_BAND; dx++) {
        if (x0 + dx >= 0 && y0 + dy >= 0 && x0 + dx < W && y0 + dy < H) win.band[(y0 + dy) * W + x0 + dx] = 1;
      }
    }
  }
}

// 1 when the stream's water k has a ford on a side and, straight on the other, more wet tiles (and the two beside them).
function ford_beside(win, k) {
  const W = win.W;
  for (let q = 0; q < 4; q++) {
    const d = win.td.side[q];
    const w = Math.abs(d) === 1 ? W : 1;
    if (win.t[k + d] !== TV_FORD) continue;
    if (wet_at(win, k - d) && wet_at(win, k - 2 * d) && wet_at(win, k - d + w) && wet_at(win, k - d - w)) return true;
  }
  return false;
}

function wet_at(win, i) {
  return wet(land_win_tile(win, i));
}

// The water a ford sits across: win.nearford.
function near_ford_make(win) {
  const N = win.W * win.H;
  win.nearford.fill(0);
  for (let k = win.W + 1; k < N - win.W - 1; k++) {
    if (win.t[k] === TV_WATER && win.mask[k] && ford_beside(win, k)) win.nearford[k] = 1;
  }
}

export function land_win_tidy(win) {
  const W = win.W;
  const td = win.td;
  td.side[0] = -1;
  td.side[1] = 1;
  td.side[2] = -W;
  td.side[3] = W;
  win.ring.set([-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1]);
  band_make(win);
  near_ford_make(win);
  for (let pass = 0; pass < TIDY_PASSES; pass++) {
    td.guard = pass < TIDY_GUARD_PASSES;
    if (tidy_pass(win)) continue;
    if (!td.guard) break;
    pass = TIDY_GUARD_PASSES - 1;
  }
}
