// A window's trails: through each cell of the window, port to port (or to the cell's hub at a trail's end), by the same A* the region uses,
// painted with a 2 x 2 brush
// (reference gen7/place.mjs lines 731-866, the stage mark 'trails+gates'). Raised land takes no path unless it is a free top (art slot). A
// trail runs on ground you can walk: a
// route tile is open when the 4 x 4 tiles round its 2 x 2 brush hold no water, thicket or raised land; sand and scrub under it turn to
// grass and its brush to path, so path
// never meets anything but grass.
// The cell's drawing (the trail's junction): every neighbour the realm's trails join this cell to is a port; two ports meet at a bend point
// 3-6 tiles off their straight line,
// one or three or more at the cell's hub tile; each port is routed to the junction. A port slides along its edge (+1, -1, +2, ...) to the
// first pair of tiles that is open on both
// sides, so the trail crosses the edge where both places can draw it. A trail clears thicket only where no way round it exists.
//   land_win_trails(C, win, X, Y)   the masks, then every cell's trail: the terrain with the paths laid, the lanes (win.lane) and the
//   trails' tops (win.pathtop)
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { RW, RH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { land_win_trail_masks, land_win_top_masks, land_win_paint, land_win_lay_top, BL_2, BL_ANY } from './window-trails.mjs';
import { land_win_anchor } from './window-trails-port.mjs';
import { land_win_near_open, land_win_route_to, land_win_route_box, tr_lx, tr_ly } from './window-trails-route.mjs';
import { HUB_X, HUB_Y, HUB_SPREAD, HUB_HALF, BEND_MIN, BEND_SPAN, BEND_TRIES, BEND_EDGE_X, BEND_EDGE_Y } from './window-trails-k.mjs';
import { clampi } from './passes-work.mjs';
import { TIPS_CAP } from './window-k.mjs';

// hash(seed, 'gen7', tag, x, y)
function cell_hash(seed, tag, x, y) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), tag), x), y));
}

// The neighbours of the cell the realm's trails join it to, once each, in the order of their key x * 1000 + y: into win.tr.nbx, nby;
// answers their count.
function neighbours(C, win, c) {
  const tr = win.tr;
  let n = 0;
  for (let e = C.tr_by_start[c]; e < C.tr_by_start[c + 1]; e++) {
    const list = C.tr_by_t[e];
    const k = C.tr_by_k[e];
    const first = C.tr_start[list];
    if (k > 0) n = nb_add(tr, n, C.tr_cells[first + k - 1]);
    if (k + 1 < C.tr_count[list]) n = nb_add(tr, n, C.tr_cells[first + k + 1]);
  }
  return n;
}

// Inserts the world cell o into the sorted list of n neighbours unless it is there; answers the new count.
function nb_add(tr, n, o) {
  const x = o % RW;
  const y = (o / RW) | 0;
  const key = x * 1000 + y;
  let at = 0;
  while (at < n && tr.nbx[at] * 1000 + tr.nby[at] < key) at++;
  if (at < n && tr.nbx[at] === x && tr.nby[at] === y) return n;
  for (let k = n; k > at; k--) {
    tr.nbx[k] = tr.nbx[k - 1];
    tr.nby[k] = tr.nby[k - 1];
  }
  tr.nbx[at] = x;
  tr.nby[at] = y;
  return n + 1;
}

// The anchors of the cell: the tile each neighbour's edge is met at, on this cell's side; the cell's stems are listed too. Answers their
// count.
function anchors_make(C, win, n) {
  const tr = win.tr;
  tr.nstem = 0;
  let count = 0;
  for (let k = 0; k < n; k++) {
    tr.nx = tr.nbx[k];
    tr.ny = tr.nby[k];
    tr.lo = C.lvC[tr.ny * RW + tr.nx];
    if (!land_win_anchor(C, win)) continue;
    tr.ax[count] = tr.px;
    tr.ay[count] = tr.py;
    tr.atop[count++] = tr.ptop;
  }
  return count;
}

// A bend: 3-6 tiles off the straight line between the two ports, to the side the hash picks, on open ground. Answers 1 with the tile in
// win.tr.tx, ty.
function bend_find(win, seed) {
  const tr = win.tr;
  const mx = (tr_lx(tr, tr.ax[0]) + tr_lx(tr, tr.ax[1])) >> 1;
  const my = (tr_ly(tr, tr.ay[0]) + tr_ly(tr, tr.ay[1])) >> 1;
  const horiz = Math.abs(tr_lx(tr, tr.ax[0]) - tr_lx(tr, tr.ax[1])) >= Math.abs(tr_ly(tr, tr.ay[0]) - tr_ly(tr, tr.ay[1]));
  const h2 = cell_hash(seed, 'bend', tr.cx, tr.cy);
  for (let m = 0; m < 2; m++) {
    const bm = tr.bk[m === 0 ? BL_2 : BL_ANY];
    for (let q = 0; q < 2; q++) {
      const sd = (q === 0) === ((h2 & 1) === 1) ? 1 : -1;
      let d = BEND_MIN + ((h2 >>> 4) % BEND_SPAN);
      for (let k = 0; k < BEND_TRIES; k++, d = d > BEND_MIN ? d - 1 : d) {
        const bx = clampi(mx + (horiz ? 0 : sd * d), BEND_EDGE_X, CW - 1 - BEND_EDGE_X);
        const by = clampi(my + (horiz ? sd * d : 0), BEND_EDGE_Y, CH - 1 - BEND_EDGE_Y);
        if (bm[(tr.oy + by) * win.W + tr.ox + bx]) continue;
        tr.tx = tr.cx * CW + bx;
        tr.ty = tr.cy * CH + by;
        return 1;
      }
    }
  }
  return 0;
}

// The cell's hub tile: the cell's middle moved 3 tiles either way by the hash, into win.tr.px, py (the nearest open tile is then
// land_win_near_open's).
function hub_set(win, seed) {
  const tr = win.tr;
  const hh = cell_hash(seed, 'hub', tr.cx, tr.cy);
  tr.px = tr.cx * CW + HUB_X + (hh % HUB_SPREAD) - HUB_HALF;
  tr.py = tr.cy * CH + HUB_Y + ((hh >>> 4) % HUB_SPREAD) - HUB_HALF;
}

// The routes of the cell: each port to the junction (or the two ports to each other, and to the hub where that fails).
function routes_make(C, win, n) {
  const tr = win.tr;
  hub_set(win, C.seed);
  let bend = 0;
  if (n === 2) {
    bend = bend_find(win, C.seed);
    if (!bend) {
      tr.tx = tr.ax[1];
      tr.ty = tr.ay[1];
      if (land_win_route_to(C, win, 0, false)) return;
    }
  }
  if (!bend) land_win_near_open(win);
  for (let i = 0; i < n; i++) land_win_route_to(C, win, i, i > 0);
}

// The stems from the ways up's cuts to their feet, then the ports' own 2 x 2 of path (always laid, so a neighbour that cannot route past a
// pinch still meets the trail at the
// shared tile); the way up's top is laid where it is.
function ports_paint(C, win, n) {
  const tr = win.tr;
  for (let k = 0; k < tr.nstem; k++) land_win_paint(C, win, tr.sx[k] - win.gx0, tr.sy[k] + 1 - win.gy0, true);
  for (let i = 0; i < n; i++) {
    if (tr.atop[i]) land_win_lay_top(win, tr.ax[i] - win.gx0, tr.ay[i] - win.gy0);
    else land_win_paint(C, win, tr.ox + tr_lx(tr, tr.ax[i]), tr.oy + tr_ly(tr, tr.ay[i]), true);
  }
}

// A way up's foot can lie in the higher cell's own rows (the lip is low in that cell): the trail runs from the cell's entry tile (the
// clamped anchor) up to the foot.
function feet_route(C, win, n) {
  const tr = win.tr;
  for (let i = 0; i < n; i++) {
    const fx = tr.ax[i] - win.gx0;
    const fy = tr.ay[i] - win.gy0;
    const inside = tr.ax[i] >= tr.cx * CW && tr.ax[i] < tr.cx * CW + CW && tr.ay[i] >= tr.cy * CH && tr.ay[i] < tr.cy * CH + CH;
    if (inside || fx < 1 || fy < 1 || fx >= win.W - 3 || fy >= win.H - 3) continue;
    land_win_paint(C, win, fx, fy, true);
    land_win_route_box(C, win, fx, fy, tr.ox + tr_lx(tr, tr.ax[i]), tr.oy + tr_ly(tr, tr.ay[i]));
  }
}

// A dead end's hub (the junction of the cell's one port) and the way the
// arm runs to it, in window tiles: land_win_run_on runs the end on once the
// land has settled.
function tip_add(win) {
  const tr = win.tr;
  const tips = win.tips;
  if (tips.n >= TIPS_CAP) {
    win.over++;
    return;
  }
  tips.x[tips.n] = tr.ox + tr_lx(tr, tr.tx);
  tips.y[tips.n] = tr.oy + tr_ly(tr, tr.ty);
  tips.dx[tips.n] = tr_lx(tr, tr.tx) - tr_lx(tr, tr.ax[0]);
  tips.dy[tips.n++] = tr_ly(tr, tr.ty) - tr_ly(tr, tr.ay[0]);
}

function cell_draw(C, win, cx, cy, i, j) {
  const c = cy * RW + cx;
  const tr = win.tr;
  tr.cx = cx;
  tr.cy = cy;
  tr.ox = i * CW;
  tr.oy = j * CH;
  tr.lc = C.lvC[c];
  tr.top = tr.lc > 0 ? 1 : 0;
  if (tr.top) land_win_top_masks(win);
  tr.bk = tr.top ? win.tbl : win.bl;
  const n = anchors_make(C, win, neighbours(C, win, c));
  if (n === 0) return;
  win.laid.fill(0);
  ports_paint(C, win, n);
  routes_make(C, win, n);
  if (n === 1 && !tr.top) tip_add(win);
  feet_route(C, win, n);
}

export function land_win_trails(C, win, X, Y) {
  land_win_trail_masks(win);
  win.tr.C = C;
  win.tr.top = 0;
  win.lane.fill(0);
  win.pathtop.fill(0);
  win.tips.n = 0;
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) {
      const cx = X - HX + i;
      const cy = Y - HY + j;
      if (cx < 0 || cy < 0 || cx >= RW || cy >= RH) continue;
      if (C.tr_by_start[cy * RW + cx + 1] > C.tr_by_start[cy * RW + cx]) cell_draw(C, win, cx, cy, i, j);
    }
  }
}
