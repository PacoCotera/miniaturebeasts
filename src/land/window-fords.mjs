// A window's fords across the streams (reference gen7/place.mjs lines 1000-1006: the loop over streamRuns). One more ford (F6): in the
// middle of every stretch of a stream that
// enters and leaves its cell and is 6 tiles long or more, a strip across it, 2 or 3 tiles along the stream (the hash of the cell), becomes
// ford, and the ground beside the ford
// (sand, scree, thicket, scrub, litter, dry, turf) grass.
//   land_win_run_fords(C, win)   every stretch's strip
//   land_win_ford_edges(win, n)  the tiles in win.list2[0 .. n) are ford now:
//                                the ground in the 3 x 3 round each that is not plain grass becomes grass.
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_hypot } from './num.mjs';
import { PORT_NONE } from './ctx-k.mjs';
import {
  TV_WATER, TV_SAND, TV_GRASS, TV_SCREE, TV_THICKET, TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_FORD,
} from './terrain-k.mjs';
import { FORD_RUN_MIN, FORD_REACH } from './window-k.mjs';

// The ground a ford's neighbour gives up to grass.
function ford_edge_ground(v) {
  return v === TV_SAND || v === TV_SCREE || v === TV_THICKET || v === TV_SCRUB || v === TV_LITTER || v === TV_DRY || v === TV_TURF;
}

export function land_win_ford_edges(win, n) {
  const { t, W, H } = win;
  for (let q = 0; q < n; q++) {
    const fx = win.list2[q] % W;
    const fy = (win.list2[q] / W) | 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const X2 = fx + dx;
        const Y2 = fy + dy;
        if (X2 < 0 || Y2 < 0 || X2 >= W || Y2 >= H) continue;
        if (ford_edge_ground(t[Y2 * W + X2])) t[Y2 * W + X2] = TV_GRASS;
      }
    }
  }
}

// 2 or 3: the strip's thickness along the stream, by the hash of the stretch's cell.
function strip_len(C, cell) {
  return 2 + (dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), C.seed), 'gen7'), 'ford'), cell)) & 1);
}

// The stretch's direction at its middle (from 3 tiles before it to 3 after): win.dir = [dx, dy, their length, or 1 where none].
function strip_dir(win, from, n) {
  const tiles = win.runs.tiles;
  const a = Math.max(0, (n >> 1) - 3);
  const b = Math.min(n - 1, (n >> 1) + 3);
  win.dir[0] = (tiles[from + b] % win.W) - (tiles[from + a] % win.W);
  win.dir[1] = ((tiles[from + b] / win.W) | 0) - ((tiles[from + a] / win.W) | 0);
  win.dir[2] = num_hypot(win.dir[0], win.dir[1]) || 1;
}

// The strip across the stretch (the tiles win.runs.tiles[from .. from + n)): the stream's water in the 15 x 15 round its middle, within
// half the thickness of the middle's
// line across the direction of the stream there, becomes ford and is listed in win.list2; answers the count.
function strip_make(win, len, from, n) {
  const tiles = win.runs.tiles;
  const { t, W, H } = win;
  const x0 = tiles[from + (n >> 1)] % W;
  const y0 = (tiles[from + (n >> 1)] / W) | 0;
  strip_dir(win, from, n);
  const dx = win.dir[0];
  const dy = win.dir[1];
  const dn = win.dir[2];
  let count = 0;
  for (let v = -FORD_REACH; v <= FORD_REACH; v++) {
    for (let u = -FORD_REACH; u <= FORD_REACH; u++) {
      const X2 = x0 + u;
      const Y2 = y0 + v;
      if (X2 < 0 || Y2 < 0 || X2 >= W || Y2 >= H || !strip_water(win, Y2 * W + X2)) continue;
      const along = (u * dx + v * dy) / dn;
      if (along < -len / 2 || along >= len / 2) continue;
      t[Y2 * W + X2] = TV_FORD;
      win.list2[count++] = Y2 * W + X2;
    }
  }
  return count;
}

// 1 when the tile k is the water a stream drew.
function strip_water(win, k) {
  return win.t[k] === TV_WATER && win.mask[k] !== 0;
}

export function land_win_run_fords(C, win) {
  const R = win.runs;
  for (let r = 0; r < R.n; r++) {
    const p = R.p[r];
    if (C.sp_in_side[p] === PORT_NONE || C.sp_out_side[p] === PORT_NONE || R.len[r] < FORD_RUN_MIN) continue;
    land_win_ford_edges(win, strip_make(win, strip_len(C, C.sp_c[p]), R.start[r], R.len[r]));
  }
}
