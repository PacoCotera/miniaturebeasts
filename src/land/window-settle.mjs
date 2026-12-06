// A window's settling (reference gen7/place.mjs lines 867-894 and 913-917: the closures `settle` and `offLane`). The set's pairs are all
// opaque (Rule 1.2-1.3): every 2 x 2
// block holds at most two terrains and they must be a pair; the lesser gives way to grass. The 2 x 2 rule alternates with the legal pass
// (Rule 1.9), and no one-row gully stays under a
// raised edge. The gates are cut once the land has settled, and it settles again round them.
//   land_win_settle_prep(C, win, X, Y)  win.island: 1 on the tiles of a map cell that is a region's swim island (the pockets there stay);
//   win.wutile: the ways
//                                   up's tiles, where the cut (drawn as path) may meet the path
//   land_win_settle(win, gated)     rounds of the minimum feature (with the cliff alone never bitten, the trail's lanes, the held stream
//   water), the pair rule on every
//                                   corner of the window to a fixed point, the one-row gully under a cliff, and the pockets filled; until a
//                                   round changes nothing. gated: the
//                                   gates' tiles (win.K.gate) keep the ground they open
//   land_win_off_lane(win)          every path tile outside every lane goes back to grass at once (never one tile at a time, which the fade
//   refilled); then the corner where
//                                   two lanes meet rounds by 1 tile: a tile with path on 3 or 4 sides joins the lane, once (never again in
//                                   the fade, so a strip of grass
//                                   between two lanes side by side is never zipped shut)
import { MW, MH } from './realm-k.mjs';
import { land_min_feature } from './passes.mjs';
import { land_fill_pockets } from './passes-2.mjs';
import { gate_region } from './gates-tiles.mjs';
import { TV_PATH, TV_GRASS, TV_CLIFF, LAND_VALUES_CLIFF, LAND_KEEP, land_block_ok } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { SETTLE_ROUNDS, SETTLE_SWEEPS, SETTLE_FEATURE_ROUNDS } from './window-k.mjs';

// The tiles of the ways up, for the pair rule: win.wutile, and their count in win.tr.nwu.
function way_up_tiles(win) {
  win.wutile.fill(0);
  win.tr.nwu = 0;
  const L = win.wayups;
  for (let k = 0; k < L.n; k++) {
    for (let y = L.y[k]; y < L.y[k] + L.h[k]; y++) {
      for (let x = L.x[k]; x < L.x[k] + L.w[k]; x++) {
        const wx = x - win.gx0;
        const wy = y - win.gy0;
        if (wx < 0 || wy < 0 || wx >= win.W || wy >= win.H || win.wutile[wy * win.W + wx]) continue;
        win.wutile[wy * win.W + wx] = 1;
        win.tr.nwu++;
      }
    }
  }
}

// What the settling reads of the window that no stage before it made: the swim islands and the ways up's tiles.
export function land_win_settle_prep(C, win, X, Y) {
  way_up_tiles(win);
  islands(C, win, X, Y);
}

function islands(C, win, X, Y) {
  win.island.fill(0);
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) {
      const cx = X - HX + i;
      const cy = Y - HY + j;
      const G = gate_region(C, cx, cy);
      if (G === null || !G.island[(cy % MH) * MW + (cx % MW)]) continue;
      for (let ty = 0; ty < CH; ty++) win.island.fill(1, (j * CH + ty) * win.W + i * CW, (j * CH + ty) * win.W + (i + 1) * CW);
    }
  }
}

// ---- the pair rule at a corner ----

// The 4 tiles round the corner (i, j) that lie in the window, into win.idx; answers their count.
function corner_tiles(win, i, j) {
  let n = 0;
  for (let q = 0; q < 4; q++) {
    const x = i - 1 + (q & 1);
    const y = j - 1 + (q >> 1);
    if (x >= 0 && y >= 0 && x < win.W && y < win.H) win.idx[n++] = y * win.W + x;
  }
  return n;
}

// The distinct terrains of the corner's tiles, in the order met, into win.vals; answers their count.
function corner_values(win, n, as_grass) {
  let m = 0;
  for (let q = 0; q < n; q++) {
    let v = win.t[win.idx[q]];
    if (as_grass && v === TV_PATH) v = TV_GRASS;
    let seen = false;
    for (let k = 0; k < m; k++) if (win.vals[k] === v) seen = true;
    if (!seen) win.vals[m++] = v;
  }
  return m;
}

// 1 when the corner needs no change: a legal block, or, at a way up's cut (drawn as path), one the path may meet.
function corner_ok(win, n) {
  if (land_block_ok(win.vals, corner_values(win, n, false))) return true;
  if (win.tr.nwu === 0) return false;
  let at_wayup = false;
  for (let q = 0; q < n; q++) if (win.wutile[win.idx[q]]) at_wayup = true;
  return at_wayup && land_block_ok(win.vals, corner_values(win, n, true));
}

// The rank order of two terrains that give way: the lesser first; a terrain the table has no rank for is equal to all.
function keep_after(p, q) {
  return LAND_KEEP[p] !== 0 && LAND_KEEP[q] !== 0 && LAND_KEEP[p] > LAND_KEEP[q];
}

// The terrains of the corner that are not grass, the lesser first (a stable insertion), into win.cand; answers their count.
function corner_cands(win, m) {
  let c = 0;
  for (let k = 0; k < m; k++) {
    const v = win.vals[k];
    if (v === TV_GRASS) continue;
    let at = c;
    while (at > 0 && keep_after(win.cand[at - 1], v)) {
      win.cand[at] = win.cand[at - 1];
      at--;
    }
    win.cand[at] = v;
    c++;
  }
  return c;
}

// The candidates that stand on a tile no stream's water holds, into win.free; answers their count.
function corner_free(win, n, c) {
  let f = 0;
  for (let k = 0; k < c; k++) {
    for (let q = 0; q < n; q++) {
      const i = win.idx[q];
      if (win.t[i] === win.cand[k] && !win.hold[i]) {
        win.free[f++] = win.cand[k];
        break;
      }
    }
  }
  return f;
}

// The corner (i, j) made right: the terrain that gives way (the first that no stream holds, unless every one of them is a stream's) becomes
// grass on the corner's tiles;
// answers the tiles changed.
function corner_fix(win, i, j) {
  const n = corner_tiles(win, i, j);
  if (corner_ok(win, n)) return 0;
  const c = corner_cands(win, corner_values(win, n, false));
  const f = corner_free(win, n, c);
  const drop = f > 0 ? win.free[0] : win.cand[0];
  let changed = 0;
  for (let q = 0; q < n; q++) {
    const k = win.idx[q];
    if (win.t[k] === drop && (!win.hold[k] || f === 0)) {
      win.t[k] = TV_GRASS;
      changed++;
    }
  }
  return changed;
}

// One sweep over every corner of the window: the common case, a block inside the window that is one terrain, is passed over at once.
function sweep(win) {
  const { t, W, H } = win;
  let n = 0;
  for (let j = 0; j <= H; j++) {
    for (let i = 0; i <= W; i++) {
      if (i > 0 && j > 0 && i < W && j < H) {
        const k = j * W + i;
        if (t[k - W - 1] === t[k - W] && t[k - W] === t[k - 1] && t[k - 1] === t[k]) continue;
      }
      n += corner_fix(win, i, j);
    }
  }
  return n;
}

// The sweeps to a fixed point: a chain along a boundary is followed at once. Answers the tiles changed.
function sweeps(win) {
  let changed = 0;
  for (let s = 0, n = 1; n && s < SETTLE_SWEEPS; s++) {
    n = sweep(win);
    changed += n;
  }
  return changed;
}

// No one-row gully stays under a raised edge: a tile between two cliff tiles of a column becomes cliff. Answers the tiles changed.
function gullies(win) {
  const { t, W, H } = win;
  let changed = 0;
  for (let y = 0; y + 2 < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (t[k] === TV_CLIFF && t[k + W] !== TV_CLIFF && t[k + 2 * W] === TV_CLIFF && !win.hold[k + W]) {
        t[k + W] = TV_CLIFF;
        changed++;
      }
    }
  }
  return changed;
}

// The minimum feature over the window; answers the tiles it changed.
function features(win) {
  win.before.set(win.t);
  land_min_feature(win.t, win.W, win.H, LAND_VALUES_CLIFF, LAND_VALUES_CLIFF, SETTLE_FEATURE_ROUNDS, true, win.lane, win.hold, win.K.w);
  let changed = 0;
  for (let k = 0; k < win.W * win.H; k++) if (win.t[k] !== win.before[k]) changed++;
  return changed;
}

export function land_win_settle(win, gated) {
  for (let round = 0; round < SETTLE_ROUNDS; round++) {
    let changed = features(win);
    changed += sweeps(win);
    changed += gullies(win);
    if (!changed) changed += land_fill_pockets(win.t, win.W, win.H, win.island, gated ? win.K.gate : null, win.K.w);
    if (!changed) break;
  }
}

// ---- the lanes ----

// How many of the 4 sides of the tile k are path.
function path_sides(t, k, W) {
  return (t[k + 1] === TV_PATH ? 1 : 0) + (t[k - 1] === TV_PATH ? 1 : 0) + (t[k + W] === TV_PATH ? 1 : 0) + (t[k - W] === TV_PATH ? 1 : 0);
}

// The grass tiles outside every lane with path on 3 or 4 sides, into win.list; answers their count.
function lane_corners(win) {
  const { t, lane, W, H } = win;
  let n = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      if (!lane[k] && t[k] === TV_GRASS && path_sides(t, k, W) >= 3) win.list[n++] = k;
    }
  }
  return n;
}

export function land_win_off_lane(win) {
  const { t, lane } = win;
  for (let k = 0; k < win.W * win.H; k++) if (t[k] === TV_PATH && !lane[k]) t[k] = TV_GRASS;
  const n = lane_corners(win);
  for (let q = 0; q < n; q++) lane[win.list[q]] = 1;
}

