// A window's spurs (reference gen7/place.mjs lines 926-966). The way up's foot (f4 fix 8): where no path reaches the foot after the passes
// (a foot in a narrow pocket: the fade
// gave the stem up), a spur is drawn from the foot along walkable ground to the nearest path tile of the foot's cell, 2 wide, by the lane
// rule (2+ tiles off cliff, lip and
// water, else 1, else the pinch); the passes run again, and a spur they do not keep is taken back. Only feet in the window's middle 3 x 3
// cells are drawn (what a spur changes
// stays in its cell), so every window that shows the foot's cell draws the same spur. The reference's list of what became of each foot
// (`footSpurs`, read by the tools only) is
// not kept.
//   land_win_spurs(C, win, X, Y)   the spur of each way up of a south stair the trail takes, in the stairs' order
import { land_stair_wayup } from './ctx-ways.mjs';
import { land_route } from './streams-route.mjs';
import { STAIR_SOUTH } from './ctx-k.mjs';
import { RW } from './realm-k.mjs';
import { TV_PATH, TV_WATER, TV_DEEP, TV_CLIFF, TV_THICKET } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { HX, HY } from './gates-k.mjs';
import { land_win_paint } from './window-trails.mjs';
import { land_win_settle, land_win_off_lane } from './window-settle.mjs';
import { land_win_fade } from './window-fade.mjs';
import { ROUTE_HW } from './window-trails-k.mjs';
import { SPUR_START_DX, SPUR_START_DY, SPUR_TRIES, SPUR_REACH } from './window-spurs-k.mjs';

// 1 when a trail of the realm runs from the cell A to the cell B of the stair i.
function trail_takes(C, i) {
  const a = C.st_ay[i] * RW + C.st_ax[i];
  const b = C.st_by[i] * RW + C.st_bx[i];
  for (let e = C.tr_by_start[a]; e < C.tr_by_start[a + 1]; e++) {
    const first = C.tr_start[C.tr_by_t[e]];
    const k = C.tr_by_k[e];
    if (k > 0 && C.tr_cells[first + k - 1] === b) return true;
    if (k + 1 < C.tr_count[C.tr_by_t[e]] && C.tr_cells[first + k + 1] === b) return true;
  }
  return false;
}

// 1 when the stair i is one whose spur this window draws: a south stair with a way up (win.wu), its foot's cell or its low cell in the
// middle 3 x 3, taken by a trail.
// Sets the foot's cell in win.sp.fcx, fcy.
function stair_wanted(C, win, i, X, Y) {
  const sp = win.sp;
  if (C.st_kind[i] !== STAIR_SOUTH || Math.abs(C.st_ax[i] - X) > 3 || C.st_ay[i] < Y - 4 || C.st_ay[i] > Y + 3) return false;
  if (!land_stair_wayup(C, i, win.wu)) return false;
  sp.fcx = Math.floor(win.wu[0] / CW);
  sp.fcy = Math.floor((win.wu[1] + 2) / CH);
  if (Math.abs(sp.fcx - X) > 1 || (Math.abs(sp.fcy - Y) > 1 && Math.abs(C.st_by[i] - Y) > 1)) return false;
  return trail_takes(C, i);
}

// 1 when path lies within 3 rows under the lip, a column each side.
function joined(win) {
  const sp = win.sp;
  for (let y = sp.fy + 1; y <= sp.fy + 3; y++) {
    for (let x = sp.fx - 1; x <= sp.fx + sp.w; x++) if (win.t[y * win.W + x] === TV_PATH) return true;
  }
  return false;
}

// The nearest path tile of the box (window tiles ox, oy, bw x bh) to the foot, as a box index; -1 where none.
function nearest(win, ox, oy, bw, bh) {
  const sp = win.sp;
  let to = -1;
  let best = 1e9;
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      if (win.t[(oy + y) * win.W + ox + x] !== TV_PATH) continue;
      const d = Math.abs(ox + x - sp.fx) + Math.abs(oy + y - sp.fy - 2);
      if (d < best) {
        best = d;
        to = y * bw + x;
      }
    }
  }
  return to;
}

// The box the spur is drawn in: the foot's cell; where it has no path, the foot's cell and the stair's low cell together. Answers 1 when
// it holds a path tile (win.sp.to).
function box_find(C, win, i, X, Y) {
  const sp = win.sp;
  sp.ox = (sp.fcx - (X - HX)) * CW;
  sp.oy = (sp.fcy - (Y - HY)) * CH;
  sp.bw = CW;
  sp.bh = CH;
  sp.to = nearest(win, sp.ox, sp.oy, sp.bw, sp.bh);
  const bx = C.st_bx[i];
  const by = C.st_by[i];
  if (sp.to < 0 && (bx !== sp.fcx || by !== sp.fcy)) {
    sp.ox = (Math.min(sp.fcx, bx) - (X - HX)) * CW;
    sp.oy = (Math.min(sp.fcy, by) - (Y - HY)) * CH;
    sp.bw = (Math.abs(bx - sp.fcx) + 1) * CW;
    sp.bh = (Math.abs(by - sp.fcy) + 1) * CH;
    sp.to = nearest(win, sp.ox, sp.oy, sp.bw, sp.bh);
  }
  return sp.to >= 0;
}

// Queues the path tile k of the foot's reach, unseen; answers 1.
function seen_push(win, k, n) {
  win.pend[k] = 1;
  win.list[n] = k;
  return n + 1;
}

// The path tiles under the lip, the seeds of the reach, into win.list and win.pend; answers their count.
function reach_seeds(win) {
  const sp = win.sp;
  let n = 0;
  win.pend.fill(0);
  for (let y = sp.fy + 1; y <= sp.fy + 3; y++) {
    for (let x = sp.fx - 1; x <= sp.fx + sp.w; x++) if (win.t[y * win.W + x] === TV_PATH) n = seen_push(win, y * win.W + x, n);
  }
  return n;
}

// The path tiles within 3 of the queued tile q, inside the box, queued; answers the new count.
function reach_grow(win, q, n) {
  const sp = win.sp;
  const x = win.list[q] % win.W;
  const y = (win.list[q] / win.W) | 0;
  for (let dy = -SPUR_REACH; dy <= SPUR_REACH; dy++) {
    for (let dx = -SPUR_REACH; dx <= SPUR_REACH; dx++) {
      const X2 = x + dx;
      const Y2 = y + dy;
      if (X2 < sp.ox || Y2 < sp.oy || X2 >= sp.ox + sp.bw || Y2 >= sp.oy + sp.bh) continue;
      const m = Y2 * win.W + X2;
      if (!win.pend[m] && win.t[m] === TV_PATH) n = seen_push(win, m, n);
    }
  }
  return n;
}

// 1 when the foot's path reaches the trail tile the spur aimed at, any break 3 tiles at most (the pinch rule): the path
// within the box, tile to tile.
function reaches(win) {
  const sp = win.sp;
  const tx = sp.ox + (sp.to % sp.bw);
  const ty = sp.oy + ((sp.to / sp.bw) | 0);
  let n = reach_seeds(win);
  for (let q = 0; q < n; q++) {
    if (Math.abs((win.list[q] % win.W) - tx) <= 1 && Math.abs(((win.list[q] / win.W) | 0) - ty) <= 1) return true;
    n = reach_grow(win, q, n);
  }
  return false;
}

// 1 when water, deep water, cliff (or thicket, with th) lies within r tiles of the 2 x 2 brush at the box tile (x,
// y), or the window ends there.
function hard(win, x, y, r, th) {
  const sp = win.sp;
  for (let dy = -r; dy <= 1 + r; dy++) {
    for (let dx = -r; dx <= 1 + r; dx++) {
      const X2 = sp.ox + x + dx;
      const Y2 = sp.oy + y + dy;
      if (X2 < 0 || Y2 < 0 || X2 >= win.W || Y2 >= win.H || hard_tile(win.t[Y2 * win.W + X2], th)) return true;
    }
  }
  return false;
}

function hard_tile(v, th) {
  return v === TV_WATER || v === TV_DEEP || v === TV_CLIFF || (th && v === TV_THICKET);
}

// The three masks the spur is routed by (tiers -1, 0 and 2) over the box, into win.spm.
function masks_build(win) {
  const sp = win.sp;
  for (let y = 0; y < sp.bh; y++) {
    for (let x = 0; x < sp.bw; x++) {
      const k = y * sp.bw + x;
      win.spm[0][k] = hard(win, x, y, 2, false) || hard(win, x, y, 1, true) ? 1 : 0;
      win.spm[1][k] = hard(win, x, y, 1, true) ? 1 : 0;
      win.spm[2][k] = hard(win, x, y, 0, true) ? 1 : 0;
    }
  }
}

// The step cost of the spur's route: 1, blocked where the mask says but for the goal.
function spur_cost(c, n, sp) {
  return sp.m[n] === 1 && n !== sp.to ? -1 : 1;
}

// The spur from the box tile `from` by the first mask that routes, then the passes; the spur stays when the foot's path now reaches the
// trail, else it is taken back.
// Answers 0 when no mask routes, 1 when a route was tried and not kept, 2 when it was kept.
function spur_from(C, win, from) {
  const sp = win.sp;
  for (let m = 0; m < 3; m++) {
    sp.m = win.spm[m];
    const n = land_route(win.rt, sp.bw, sp.bh, from, sp.to, spur_cost, sp, ROUTE_HW);
    if (n === 0) continue;
    win.t0.set(win.t);
    win.l0.set(win.lane);
    for (let k = 0; k < n; k++) land_win_paint(C, win, sp.ox + (win.rt.path[k] % sp.bw), sp.oy + ((win.rt.path[k] / sp.bw) | 0), false);
    land_win_settle(win, true);
    land_win_off_lane(win);
    land_win_fade(win, true);
    if (joined(win) && reaches(win)) return 2;
    win.t.set(win.t0);
    win.lane.set(win.l0);
    return 1;
  }
  return 0;
}

// The spur of the foot, from the first start (below the lip, then further down and aside) that routes: answers nothing.
function spur_draw(C, win) {
  const sp = win.sp;
  let tries = 0;
  masks_build(win);
  for (let s = 0; s < SPUR_START_DX.length && tries < SPUR_TRIES; s++) {
    const sx = sp.fx + SPUR_START_DX[s] - sp.ox;
    const sy = sp.fy + SPUR_START_DY[s] - sp.oy;
    if (sx < 0 || sy < 0 || sx > sp.bw - 2 || sy > sp.bh - 2 || hard(win, sx, sy, 0, true)) continue;
    const r = spur_from(C, win, sy * sp.bw + sx);
    if (r === 2) return;
    if (r === 1) tries++;
  }
}

// The way up of the stair i (win.wu), if its foot has no path: its spur.
function spur_one(C, win, i, X, Y) {
  const sp = win.sp;
  sp.fx = win.wu[0] - win.gx0;
  sp.fy = win.wu[1] - win.gy0;
  sp.w = 2;
  if (joined(win) || !box_find(C, win, i, X, Y)) return;
  if (sp.bw * sp.bh > win.spm[0].length) {
    win.over++;
    return;
  }
  spur_draw(C, win);
}

export function land_win_spurs(C, win, X, Y) {
  win.tr.top = 0;
  for (let i = 0; i < C.st_n; i++) if (stair_wanted(C, win, i, X, Y)) spur_one(C, win, i, X, Y);
}
