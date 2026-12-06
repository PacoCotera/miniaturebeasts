// A stream drawn into a window, and a bridge laid on it (reference gen7/streams.mjs:55-117, 121-152: drawStream, layBridge). Each stretch
// of a stream is drawn like the trail: port to port through the
// cell's bend point, by the same A*, on the window's tiles, painted as water with a square brush that widens along the run.
// The window is the record win = { t, raised, mask, W, H, gx0, gy0 }: t (Uint8Array W x H, the terrain), raised (1 on raised land), mask (1
// on the water a stream drew), its size, and the world tile of its
// corner. The cell at window offset (ox, oy) is CW x CH tiles.
//   land_draw_arrays(C)                       the scratch of a draw (the context's record calls it once)
//   land_draw_stream(C, win, ox, oy, p, fx, fy, has_falls, up) draws the piece p (streams.mjs) of the cell at (ox, oy). The falls' foot
//   (fx, fy) is cell-local (fy may be negative: the lip lies in the cell
//        above) and replaces the water's start at its port when has_falls is 1; up rows above the cell join the route's grid. Answers the
//        count of tiles of the route, or 0 where nothing was drawn
//        (the reference's null). The route's window tile indices are C.dr_tiles[0 .. count), and C.dr_rin, C.dr_rout (1 when raised land or
//        a cliff stopped the water within 3 tiles of the piece's
//        port in or out), C.dr_slope (1 when the stream ran straighter on a slope) are the properties the reference puts on its answer
//   land_lay_bridge(C, win, b) lays bridge b of the realm: from the span's middle tile along the bank row (and the row after it), every
//   water or deep tile of the unbroken run
//        becomes bridge, 2 wide, both ways to the dry ground. Answers the count of tiles laid
import { num_round } from './num.mjs';
import { RW } from './realm-k.mjs';
import { land_route_new, land_route } from './streams-route.mjs';
import { simplex_at } from './simplex.mjs';
import { TV_WATER, TV_DEEP, TV_THICKET, TV_CLIFF, TV_BRIDGE } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { PORT_E, PORT_S, PORT_W, PORT_N, PORT_NONE } from './ctx-k.mjs';

export const WANDER = 2.2;           // the A* wander of a stream on open ground (drawn length over straight distance 1.1 to 1.4)
export const WANDER_SLOPE = 0.15;    // on a slope: raised land within 8 tiles of the bend
const SLOPE_REACH = 8;
const ROUTE_HW = 2;
const ROUTE_CAP = CW * (CH + 8);     // the route's grid: the cell's rows and the 8 above it a falls' foot may need
const ALL_CAP = 4096;

export function land_draw_arrays(C) {
  C.rt = land_route_new(ROUTE_CAP);
  C.dr = { C, win: null, ox: 0, oy: 0, up: 0, falls: 0, margin: 0, to: 0, wander: 0 };
  C.dr_x = new Int32Array(3);
  C.dr_y = new Int32Array(3);
  C.dr_all = new Int32Array(ALL_CAP);
  C.dr_tiles = new Int32Array(ALL_CAP);
  C.dr_rin = 0;
  C.dr_rout = 0;
  C.dr_slope = 0;
}

// The cell-local tile where a port's brush is centred: its first row or column of the edge plus the brush's reach. Into dr_x[k], dr_y[k].
function start_tile(C, k, side, off, w) {
  const o = off + ((w - 1) >> 1);
  C.dr_x[k] = side === PORT_W ? 0 : side === PORT_E ? CW - 1 : o;
  C.dr_y[k] = side === PORT_N ? 0 : side === PORT_S ? CH - 1 : o;
}

// The way points of the piece p in the route's grid (the falls' foot or the port in, the bend, the port out); answers their count.
function way_points(C, p, fx, fy, has_falls, up) {
  let n = 0;
  if (has_falls) {
    C.dr_x[n] = fx;
    C.dr_y[n++] = fy;
  } else if (C.sp_in_side[p] !== PORT_NONE) start_tile(C, n++, C.sp_in_side[p], C.sp_in_off[p], C.sp_w_in[p]);
  C.dr_x[n] = C.sp_bend_x[p];
  C.dr_y[n++] = C.sp_bend_y[p];
  if (C.sp_out_side[p] !== PORT_NONE) start_tile(C, n++, C.sp_out_side[p], C.sp_out_off[p], C.sp_w_out[p]);
  for (let i = 0; i < n; i++) C.dr_y[i] += up;
  return n;
}

// 1 when raised land stands within m tiles of the cell-local (x, y) of the route's grid.
function near_raised(win, ox, oy, up, x, y, m) {
  for (let dy = -m; dy <= m; dy++) {
    for (let dx = -m; dx <= m; dx++) {
      const X = ox + x + dx;
      const Y = oy - up + y + dy;
      if (X >= 0 && Y >= 0 && X < win.W && Y < win.H && win.raised[Y * win.W + X]) return true;
    }
  }
  return false;
}

// The A*'s cost of a step into the cell n of the route's grid: open ground first, then nearer the walls; blocked within the margin of
// raised land (but for the goal).
function stream_cost(c, n, rec) {
  const win = rec.win;
  const x = n % CW;
  const y = (n / CW) | 0;
  if (n !== rec.to && near_raised(win, rec.ox, rec.oy, rec.up, x, y, rec.margin)) return -1;
  const k = (rec.oy - rec.up + y) * win.W + rec.ox + x;
  const wob = simplex_at(rec.C.nP, win.gx0 + rec.ox + x, win.gy0 + rec.oy - rec.up + y);
  return 1 + rec.wander * (0.5 + 0.5 * wob) + (k >= 0 && k < win.W * win.H && win.t[k] === TV_THICKET ? 2 : 0);
}

// The route through every way point at a margin into dr_all: answers its length, or 0 when a leg has none.
function route_all(C, np, margin) {
  const rec = C.dr;
  rec.margin = margin;
  let len = 0;
  for (let s = 0; s + 1 < np; s++) {
    const from = C.dr_y[s] * CW + C.dr_x[s];
    const to = C.dr_y[s + 1] * CW + C.dr_x[s + 1];
    rec.to = to;
    const n = land_route(C.rt, CW, rec.up + CH, from, to, stream_cost, rec, ROUTE_HW);
    if (n === 0) return 0;
    for (let i = s ? 1 : 0; i < n; i++) C.dr_all[len++] = C.rt.path[i];
  }
  return len;
}

// A straight run between the way points (the ports must still meet across the edge): along the longer way first.
function straight_all(C, np) {
  let len = 0;
  for (let s = 0; s + 1 < np; s++) {
    let x = C.dr_x[s];
    let y = C.dr_y[s];
    const bx = C.dr_x[s + 1];
    const by = C.dr_y[s + 1];
    if (!s) C.dr_all[len++] = y * CW + x;
    while (x !== bx || y !== by) {
      if (x !== bx && (y === by || Math.abs(bx - x) >= Math.abs(by - y))) x += Math.sign(bx - x);
      else y += Math.sign(by - y);
      C.dr_all[len++] = y * CW + x;
    }
  }
  return len;
}

// The water of a brush w wide at the route's tile (x, y): raised land, a cliff and deep water are never drawn over; the first and last 3
// tiles note that raised land or a cliff stopped it.
function brush_tile(C, win, rec, p, k, i, n) {
  if (win.raised[k] || win.t[k] === TV_CLIFF) {
    if (i < 3 && C.sp_in_side[p] !== PORT_NONE && !rec.falls) C.dr_rin = 1;
    if (i >= n - 3 && C.sp_out_side[p] !== PORT_NONE) C.dr_rout = 1;
    return;
  }
  if (win.t[k] === TV_DEEP) return;
  win.t[k] = TV_WATER;
  win.mask[k] = 1;
}

function paint_brush(C, win, rec, p, x, y, w, i, n) {
  const a = (w - 1) >> 1;
  const b = w >> 1;
  for (let dy = -a; dy <= b; dy++) {
    for (let dx = -a; dx <= b; dx++) {
      const X = rec.ox + x + dx;
      const Y = rec.oy - rec.up + y + dy;
      if (X >= 0 && Y >= 0 && X < win.W && Y < win.H) brush_tile(C, win, rec, p, Y * win.W + X, i, n);
    }
  }
}

// The route's tiles painted; a mouth ends where the stream meets the water it joins. Answers the count of tiles kept.
function paint_route(C, win, rec, p, n) {
  let kept = 0;
  for (let i = 0; i < n; i++) {
    const x = C.dr_all[i] % CW;
    const y = (C.dr_all[i] / CW) | 0;
    const w = num_round(C.sp_w_in[p] + (C.sp_w_out[p] - C.sp_w_in[p]) * (n > 1 ? i / (n - 1) : 1));
    const k = (rec.oy - rec.up + y) * win.W + rec.ox + x;
    if (C.sp_mouth[p] && i > 0 && k >= 0 && k < win.W * win.H && (win.t[k] === TV_WATER || win.t[k] === TV_DEEP) && !win.mask[k]) break;
    paint_brush(C, win, rec, p, x, y, w, i, n);
    C.dr_tiles[kept++] = k;
  }
  return kept;
}

export function land_draw_stream(C, win, ox, oy, p, fx, fy, has_falls, up) {
  const np = way_points(C, p, fx, fy, has_falls, up);
  if (np < 2) return 0;
  const rec = C.dr;
  rec.win = win;
  rec.ox = ox;
  rec.oy = oy;
  rec.up = up;
  rec.falls = has_falls;
  const wmax = Math.max(C.sp_w_in[p], C.sp_w_out[p]);
  const slope = near_raised(win, ox, oy, up, C.sp_bend_x[p], C.sp_bend_y[p] + up, SLOPE_REACH);
  rec.wander = slope ? WANDER_SLOPE : WANDER;
  let n = route_all(C, np, (wmax >> 1) + 2);
  if (n === 0) n = route_all(C, np, 1);
  if (n === 0) n = route_all(C, np, 0);
  if (n === 0) n = straight_all(C, np);
  C.dr_rin = 0;
  C.dr_rout = 0;
  C.dr_slope = slope ? 1 : 0;
  return paint_route(C, win, rec, p, n);
}

// ---- the bridges ----

// The window index of the bridge's tile at distance d along the span from (px, py), or -1 outside the window.
function bridge_at(win, horiz, px, py, d) {
  const x = (horiz ? px + d : px) - win.gx0;
  const y = (horiz ? py : py + d) - win.gy0;
  return x < 0 || y < 0 || x >= win.W || y >= win.H ? -1 : y * win.W + x;
}

function bridge_wet(win, k) {
  return k >= 0 && (win.t[k] === TV_WATER || win.t[k] === TV_DEEP);
}

// One row of the bridge: the unbroken run of water or deep tiles through the tile (px, py), both ways,
// becomes bridge; answers the tiles laid.
function bridge_row(win, horiz, px, py) {
  let n = 0;
  if (!bridge_wet(win, bridge_at(win, horiz, px, py, 0))) return 0;
  for (let d = 0; bridge_wet(win, bridge_at(win, horiz, px, py, d)); d++) {
    win.t[bridge_at(win, horiz, px, py, d)] = TV_BRIDGE;
    n++;
  }
  for (let d = -1; bridge_wet(win, bridge_at(win, horiz, px, py, d)); d--) {
    win.t[bridge_at(win, horiz, px, py, d)] = TV_BRIDGE;
    n++;
  }
  return n;
}

export function land_lay_bridge(C, win, b) {
  const horiz = C.tr_br_axis[b] === 1;
  const c0 = C.tr_br_cells[b * 2];
  const cn = C.tr_br_cells[b * 2 + C.tr_br_n[b] - 1];
  const c0x = c0 % RW;
  const c0y = (c0 / RW) | 0;
  const cnx = cn % RW;
  const cny = (cn / RW) | 0;
  const mx = horiz ? (((c0x + cnx) / 2 + 0.5) * CW) | 0 : c0x * CW + C.bl_off[b];
  const my = horiz ? c0y * CH + C.bl_off[b] : (((c0y + cny) / 2 + 0.5) * CH) | 0;
  let n = 0;
  for (let row = 0; row < 2; row++) n += bridge_row(win, horiz, horiz ? mx : mx + row, horiz ? my + row : my);
  return n;
}
