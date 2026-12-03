// A window's last touches (reference gen7/place.mjs lines 1034-1057): the lips of the trails' tops and the wander of the grass family's
// rims.
//   land_win_lips(win)     a cliff tile beside a trail's top (win.pathtop on a cliff tile) and beside path is a lip of that top: it is
//   marked too (found first, marked after)
//   land_win_wander(C, win) the rim of every patch of grass, dry grass, turf, litter and scrub wanders -2..2 tiles by the world's own
//   wander of its row and column: a tile takes the
//                          terrain of the tile that far off (as it was before) when that leaves every block legal; litter and scrub give
//                          way to grass
import { TV_PATH, TV_GRASS, TV_CLIFF, TV_DRY, TV_TURF, TV_LITTER, TV_SCRUB, land_wander } from './terrain-k.mjs';
import { clampi } from './passes-work.mjs';
import { land_win_blocks_ok } from './window-tidy.mjs';

// 1 when the tile k is a cliff tile that is not a top yet and has a top cliff tile and path beside it.
function is_lip(win, k) {
  const { t, W } = win;
  if (t[k] !== TV_CLIFF || win.pathtop[k]) return false;
  return (top_at(win, k - W) || top_at(win, k + W) || top_at(win, k - 1) || top_at(win, k + 1))
    && (t[k - W] === TV_PATH || t[k + W] === TV_PATH || t[k - 1] === TV_PATH || t[k + 1] === TV_PATH);
}

// 1 when the tile c is a cliff tile that is a trail's top.
function top_at(win, c) {
  return win.pathtop[c] === 1 && win.t[c] === TV_CLIFF;
}

export function land_win_lips(win) {
  const { W, H } = win;
  let n = 0;
  for (let y = 1; y + 1 < H; y++) {
    for (let x = 1; x + 1 < W; x++) if (is_lip(win, y * W + x)) win.list[n++] = y * W + x;
  }
  for (let q = 0; q < n; q++) win.pathtop[win.list[q]] = 1;
}

// 1 when the terrain is of the grass family the wander moves.
function grassy(v) {
  return v === TV_GRASS || v === TV_DRY || v === TV_TURF || v === TV_LITTER || v === TV_SCRUB;
}

// What the tile of terrain v takes of the terrain s the wander points at: s itself, if it is of the family (but scrub never in dry grass or
// turf), else grass for litter and scrub.
function wander_to(v, s) {
  if (grassy(s) && !(s === TV_SCRUB && (v === TV_DRY || v === TV_TURF))) return s;
  return v === TV_LITTER || v === TV_SCRUB ? TV_GRASS : v;
}

// The wander of the tile i, from the copy in win.t0: the tile is changed when that leaves every block legal.
function wander_tile(C, win, i) {
  const { t, t0, W, H } = win;
  const v = t0[i];
  if (!grassy(v) || t[i] !== v) return;
  const x = i % W;
  const y = (i / W) | 0;
  const jx = clampi(x + land_wander(C.seed, 1, win.gy0 + y), 0, W - 1);
  const jy = clampi(y + land_wander(C.seed, 2, win.gx0 + x), 0, H - 1);
  const s = t0[jy * W + jx];
  if (s === v) return;
  const to = wander_to(v, s);
  if (to === v) return;
  t[i] = to;
  if (!land_win_blocks_ok(win, i)) t[i] = v;
}

export function land_win_wander(C, win) {
  win.t0.set(win.t);
  for (let i = 0; i < win.W * win.H; i++) wander_tile(C, win, i);
}
