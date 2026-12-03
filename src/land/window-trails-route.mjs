// A trail's routes inside a cell (reference gen7/place.mjs lines 816-864: the cell's lx, ly, wAt, nearOpen, nearLaid, routeTo and
// routeBox), on the window's trail record
// win.tr. The A* is streams-route.mjs's (the reference's `route`); its step cost is a named function with the record as its argument.
// The cell being drawn is win.tr.cx, win.tr.cy at the window offset win.tr.ox, win.tr.oy (tiles), its masks win.tr.bk (win.bl, or win.tbl
// for a raised cell), the lines
// laid so far win.laid (cell-local, CW x CH).
//   land_win_near_open(win)   the world tile (win.tr.tx, win.tr.ty) nearest the world tile (win.tr.px, win.tr.py) that is open: the ground
//   a trail can use as it is, then
//                             ground it may clear thicket on; the tile itself when there is none
//   land_win_route_to(C, win, i, join)   routes from the anchor i to the world tile (win.tr.tx, win.tr.ty) by the tiers in turn: -1 open
//   ground 2 tiles off cliff and
//                             water (a trail keeps 0 or 2+ tiles from them, never 1); 0 open ground; 1 may clear thicket; 2 a narrow neck
//                             (a shore pinch): only the
//                             2 x 2 brush must be dry and clear of raised land; 3 the last resort, water crossed at a high cost (the brush
//                             is never laid on water).
//                             An arm after the first (join) ends where it first comes within 3 tiles of a line laid, joined by the brushes
//                             straight across to it, so two
//                             arms meet and never run side by side. Answers 1 when a route was laid, else 0
//   land_win_route_box(C, win, ax, ay, bx, by)   a way up's foot can lie in the higher cell's own rows: the trail runs from the cell's
//   entry tile up to the foot, over the
//                             window (window tiles); answers 1 when routed
import { simplex_at } from './simplex.mjs';
import { land_route } from './streams-route.mjs';
import { TV_SAND } from './terrain-k.mjs';
import { clampi } from './passes-work.mjs';
import { CW, CH } from './levels-k.mjs';
import { BL_ANY, BL_T, BL_B, BL_C, BL_2, land_win_paint } from './window-trails.mjs';
import { JOIN, BOX_PAD, COST_WANDER, COST_SAND, COST_ROUGH, COST_CLEAR, COST_PINCH } from './window-trails-k.mjs';
import { NEAR_OPEN_REACH, ROUTE_HW } from './window-trails-k.mjs';
import { ROUTE_CAP } from './window.mjs';

const NEAR_MASKS = Int8Array.of(BL_2, BL_ANY, BL_T);

// The cell-local tile of the world tile (x, y) of the cell being drawn, held inside the cell.
export function tr_lx(tr, x) {
  return Math.min(Math.max(x - tr.cx * CW, 0), CW - 1);
}

export function tr_ly(tr, y) {
  return Math.min(Math.max(y - tr.cy * CH, 0), CH - 1);
}

// The window index of the cell-local tile (x, y).
function w_at(win, x, y) {
  return (win.tr.oy + y) * win.W + win.tr.ox + x;
}

export function land_win_near_open(win) {
  const tr = win.tr;
  const px = tr_lx(tr, tr.px);
  const py = tr_ly(tr, tr.py);
  for (let m = 0; m < NEAR_MASKS.length; m++) {
    const bl = tr.bk[NEAR_MASKS[m]];
    for (let r = 0; r <= NEAR_OPEN_REACH; r++) if (open_ring(win, bl, px, py, r)) return;
  }
  tr.tx = tr.px;
  tr.ty = tr.py;
}

// The first open tile on the ring r round the cell-local tile (px, py), in scan order, into win.tr.tx, ty; answers 1 when found.
function open_ring(win, bl, px, py, r) {
  const tr = win.tr;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = px + dx;
      const y = py + dy;
      if (x < 2 || y < 2 || x > CW - 4 || y > CH - 4 || bl[w_at(win, x, y)]) continue;
      tr.tx = tr.cx * CW + x;
      tr.ty = tr.cy * CH + y;
      return true;
    }
  }
  return false;
}

// ---- inside the cell ----

// The step cost into the cell-local tile n at the tier's mask: blocked tiles but for the goal, else 1 plus the trail noise, sand, rough
// ground, thicket cleared, the pinch.
function cell_cost(c, n, tr) {
  const win = tr.win;
  const w = w_at(win, n % CW, (n / CW) | 0);
  if (tr.rbl[w] && n !== tr.rto) return -1;
  const wob = simplex_at(tr.C.nP, win.gx0 + (w % win.W), win.gy0 + ((w / win.W) | 0));
  return 1 + COST_WANDER * (0.5 + 0.5 * wob) + (win.ground[w] === TV_SAND ? COST_SAND : 0) + COST_ROUGH * win.rough[w]
    + (tr.rclear && tr.bk[BL_ANY][w] ? COST_CLEAR : 0) + (tr.rtier === 3 && tr.bk[BL_B][w] ? COST_PINCH : 0);
}

// The first tile of the lines laid within JOIN tiles of the cell-local tile c, ring by ring in scan order; -1 where none.
function near_laid(win, c) {
  const x = c % CW;
  const y = (c / CW) | 0;
  for (let r = 0; r <= JOIN; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const X = x + dx;
        const Y = y + dy;
        if (X >= 0 && Y >= 0 && X < CW && Y < CH && win.laid[Y * CW + X]) return Y * CW + X;
      }
    }
  }
  return -1;
}

// The mask a tier routes by (the cell's own: a raised cell's are the ones with the free tops open).
function tier_mask(tr, tier) {
  if (tier === 3) return tr.bk[BL_C];
  if (tier === 2) return tr.bk[BL_B];
  if (tier > 0) return tr.bk[BL_T];
  return tier === -1 ? tr.bk[BL_2] : tr.bk[BL_ANY];
}

// The route found, cut where it first comes near a line laid and joined to it by straight steps (the brushes between overlap, never only
// touch at a corner).
function route_join(win, n) {
  const path = win.rt.path;
  for (let i = 0; i < n; i++) {
    const m = near_laid(win, path[i]);
    if (m < 0) continue;
    let x = path[i] % CW;
    let y = (path[i] / CW) | 0;
    const mx = m % CW;
    const my = (m / CW) | 0;
    let len = i + 1;
    while (Math.max(Math.abs(mx - x), Math.abs(my - y)) > 1) {
      x += Math.sign(mx - x);
      y += Math.sign(my - y);
      path[len++] = y * CW + x;
    }
    return len;
  }
  return n;
}

export function land_win_route_to(C, win, i, join) {
  const tr = win.tr;
  const from = tr_ly(tr, tr.ay[i]) * CW + tr_lx(tr, tr.ax[i]);
  const to = tr_ly(tr, tr.ty) * CW + tr_lx(tr, tr.tx);
  for (let tier = -1; tier <= 3; tier++) {
    tr.rbl = tier_mask(tr, tier);
    tr.rclear = tier > 0;
    tr.rtier = tier;
    tr.rto = to;
    let n = land_route(win.rt, CW, CH, from, to, cell_cost, tr, ROUTE_HW);
    if (n === 0) continue;
    if (join) n = route_join(win, n);
    for (let k = 0; k < n; k++) {
      const c = win.rt.path[k];
      land_win_paint(C, win, tr.ox + (c % CW), tr.oy + ((c / CW) | 0), tr.rclear);
      win.laid[c] = 1;
    }
    return 1;
  }
  return 0;
}

// ---- over the window ----

// The step cost of the route box (window tiles x0, y0, w bw): as the cell's, without the sand.
function box_cost(c, n, tr) {
  const win = tr.win;
  const w = (tr.by0 + ((n / tr.bw) | 0)) * win.W + tr.bx0 + (n % tr.bw);
  if (tr.rbl[w] && n !== tr.rto) return -1;
  const wob = simplex_at(tr.C.nP, win.gx0 + (w % win.W), win.gy0 + ((w / win.W) | 0));
  return 1 + COST_WANDER * (0.5 + 0.5 * wob) + COST_ROUGH * win.rough[w] + (tr.rclear && tr.bk[BL_ANY][w] ? COST_CLEAR : 0);
}

// The box round the two window tiles (a pad before the nearer, one more after the farther), held inside the window; into win.tr.bx0, by0,
// bw, bh.
function box_set(win, ax, ay, bx, by) {
  const tr = win.tr;
  tr.bx0 = clampi(Math.min(ax, bx) - BOX_PAD, 1, win.W - 3);
  tr.by0 = clampi(Math.min(ay, by) - BOX_PAD, 1, win.H - 3);
  tr.bw = clampi(Math.max(ax, bx) + BOX_PAD + 1, 3, win.W - 1) - tr.bx0;
  tr.bh = clampi(Math.max(ay, by) + BOX_PAD + 1, 3, win.H - 1) - tr.by0;
}

export function land_win_route_box(C, win, ax, ay, bx, by) {
  const tr = win.tr;
  box_set(win, ax, ay, bx, by);
  if (tr.bw * tr.bh > ROUTE_CAP) {
    win.over++;
    return 0;
  }
  const from = (ay - tr.by0) * tr.bw + ax - tr.bx0;
  const to = (by - tr.by0) * tr.bw + bx - tr.bx0;
  for (let tier = 0; tier <= 2; tier++) {
    tr.rbl = tier === 2 ? tr.bk[BL_B] : tier > 0 ? tr.bk[BL_T] : tr.bk[BL_ANY];
    tr.rclear = tier > 0;
    tr.rto = to;
    const n = land_route(win.rt, tr.bw, tr.bh, from, to, box_cost, tr, ROUTE_HW);
    if (n === 0) continue;
    for (let k = 0; k < n; k++) {
      const c = win.rt.path[k];
      land_win_paint(C, win, tr.bx0 + (c % tr.bw), tr.by0 + ((c / tr.bw) | 0), tr.rclear);
    }
    return 1;
  }
  return 0;
}
