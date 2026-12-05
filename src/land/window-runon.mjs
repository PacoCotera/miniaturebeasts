// A trail's dead end runs on to the drawn edge of what it was cut back to (owner bug 161; the reference's block after topsOf in gen7/place.mjs
// windowOf, commit #831 after the pin f901589).
// The realm cuts a dead end on cell data, but the water and the trees are drawn a few tiles off the hub (and the passes shave them), so on the
// settled land the end is run on, a brush at a time in the arm's direction, to the nearest water or thicket tile ahead of it within END_REACH
// tiles; a brush that would make an illegal 2 x 2 block is not laid, so the end stops at the nearest legal tile. No new piece.
//   land_win_run_on(win)   every dead end the trails of the window left (win.tips: its hub tile and the way the arm runs) is run on, in place on
//                          win.t; it reads win.top, so it comes after the tops
import { TV_DEEP, TV_WATER, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, land_block_ok } from './terrain-k.mjs';
import { num_hypot } from './num.mjs';
import { RUNON_REACH, RUNON_CANDS } from './window-k.mjs';

function is_wet(v) {
  return v === TV_WATER || v === TV_DEEP || v === TV_THICKET;
}

function is_bad(v) {
  return is_wet(v) || v === TV_CLIFF;
}

// The 2 x 2 blocks, of the nine round the brush at (x, y), that are not legal.
function blocks_bad(win, x, y) {
  const { t, W, H, vals } = win;
  let n = 0;
  for (let by = y - 1; by <= y + 1; by++) {
    for (let bx = x - 1; bx <= x + 1; bx++) {
      if (bx < 0 || by < 0 || bx + 1 >= W || by + 1 >= H) continue;
      vals[0] = t[by * W + bx];
      vals[1] = t[by * W + bx + 1];
      vals[2] = t[(by + 1) * W + bx];
      vals[3] = t[(by + 1) * W + bx + 1];
      if (!land_block_ok(vals, 4)) n++;
    }
  }
  return n;
}

// 1 when the brush at (x, y) lies within a tile of (tx, ty), side by side.
function touches(x, y, tx, ty) {
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) if (Math.abs(x + dx - tx) + Math.abs(y + dy - ty) <= 1) return true;
  }
  return false;
}

// 1 when a tile of the brush at (x, y) is water, thicket, cliff or a top.
function brush_blocked(win, x, y) {
  const { t, top, W } = win;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const k = (y + dy) * W + x + dx;
      if (is_bad(t[k]) || top[k]) return true;
    }
  }
  return false;
}

function undo_set(win, k, v) {
  const ro = win.ro;
  ro.uk[ro.un] = k;
  ro.uv[ro.un++] = win.t[k];
  win.t[k] = v;
}

// Path meets grass only: a litter, scrub, sand or dry tile beside the brush (never water, thicket, cliff or a top) gives way to grass.
function brush_grass(win, x, y) {
  const { t, top, W } = win;
  for (let yy = y - 1; yy <= y + 2; yy++) {
    for (let xx = x - 1; xx <= x + 2; xx++) {
      const k = yy * W + xx;
      if (t[k] !== TV_PATH && t[k] !== TV_GRASS && !is_bad(t[k]) && !top[k]) undo_set(win, k, TV_GRASS);
    }
  }
}

// Lays a brush at (x, y) unless it meets water, thicket, cliff or a top, or makes an illegal 2 x 2 block; answers 1 when laid.
function brush_try(win, x, y) {
  const { W, H, ro } = win;
  if (x < 2 || y < 2 || x + 3 >= W || y + 3 >= H || brush_blocked(win, x, y)) return 0;
  const before = blocks_bad(win, x, y);
  ro.un = 0;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) undo_set(win, (y + dy) * W + x + dx, TV_PATH);
  }
  brush_grass(win, x, y);
  if (blocks_bad(win, x, y) <= before) return 1;
  for (let i = ro.un - 1; i >= 0; i--) win.t[ro.uk[i]] = ro.uv[i];
  return 0;
}

// The next brush towards (tx, ty) from (x, y): straight on, else a row (or a column) to either side of the line, so the end jogs round a
// ragged edge. Answers 1 with the brush in win.ro.sx, sy.
function brush_step(win, x, y, tx, ty) {
  const ro = win.ro;
  const horiz = Math.abs(tx - x) >= Math.abs(ty - y);
  const nx = x + (horiz ? Math.sign(tx - x) : 0);
  const ny = y + (horiz ? 0 : Math.sign(ty - y));
  for (let k = 0; k < 3; k++) {
    const side = k === 0 ? 0 : k === 1 ? -1 : 1;
    ro.sx = horiz ? nx : nx + side;
    ro.sy = horiz ? ny + side : ny;
    if (brush_try(win, ro.sx, ro.sy)) return 1;
  }
  return 0;
}

// Runs from (jx, jy) towards the target; answers the brushes laid.
function run_to(win, jx, jy, tx, ty) {
  const ro = win.ro;
  let x = jx;
  let y = jy;
  let laid = 0;
  for (let n = 0; n < 2 * RUNON_REACH + 2 && !touches(x, y, tx, ty); n++) {
    if (!brush_step(win, x, y, tx, ty)) break;
    x = ro.sx;
    y = ro.sy;
    laid++;
  }
  return laid;
}

// Keeps the candidate (d, x, y) among the nearest RUNON_CANDS, ordered by distance, then row, then column.
function cand_keep(ro, d, x, y) {
  let i = ro.n;
  while (i > 0 && (d < ro.d[i - 1] || (d === ro.d[i - 1] && (y < ro.y[i - 1] || (y === ro.y[i - 1] && x < ro.x[i - 1]))))) i--;
  if (i >= RUNON_CANDS) return;
  const last = ro.n < RUNON_CANDS ? ro.n : RUNON_CANDS - 1;
  for (let k = last; k > i; k--) {
    ro.d[k] = ro.d[k - 1];
    ro.x[k] = ro.x[k - 1];
    ro.y[k] = ro.y[k - 1];
  }
  ro.d[i] = d;
  ro.x[i] = x;
  ro.y[i] = y;
  if (ro.n < RUNON_CANDS) ro.n++;
}

// The water or thicket tiles ahead of the end (within the reach, at least 1.5 tiles off, in the half-plane the arm runs): the nearest into win.ro.
function cands_find(win, tip) {
  const { t, W, H, ro } = win;
  const jx = win.tips.x[tip];
  const jy = win.tips.y[tip];
  const dirX = win.tips.dx[tip];
  const dirY = win.tips.dy[tip];
  const dirN = num_hypot(dirX, dirY) || 1;
  ro.n = 0;
  for (let y = Math.max(2, jy - RUNON_REACH); y <= Math.min(H - 3, jy + RUNON_REACH); y++) {
    for (let x = Math.max(2, jx - RUNON_REACH); x <= Math.min(W - 3, jx + RUNON_REACH); x++) {
      if (!is_wet(t[y * W + x])) continue;
      const d = num_hypot(x - jx, y - jy);
      if (d > 1.5 && (x - jx) * dirX + (y - jy) * dirY >= 0.5 * d * dirN) cand_keep(ro, d, x, y);
    }
  }
}

export function land_win_run_on(win) {
  const { t, W, ro } = win;
  for (let tip = 0; tip < win.tips.n; tip++) {
    const jx = win.tips.x[tip];
    const jy = win.tips.y[tip];
    if (t[jy * W + jx] !== TV_PATH) continue;
    cands_find(win, tip);
    for (let c = 0; c < ro.n; c++) if (run_to(win, jx, jy, ro.x[c], ro.y[c]) > 0) break;
  }
}
