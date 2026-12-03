// A window's streams (reference gen7/place.mjs lines 682-724, the stage mark 'streams'; F6, streams.mjs): each stretch of the realm's
// streams through the window's
// cells, port to port through the cell's bend point, 2 to 4 tiles of water by flow; then the realm's bridges over their rivers. Raised
// land is never drawn over.
// land_win_streams(C, win, X, Y)   the stretches drawn (win.runs keeps them for the fords), the falls' slots (win.falls), the banks of
// the water kept to grass,
//                                    the bridges laid, the water near a place's edge held (win.hold)
// The ways up (window-wayups.mjs) and the raised land are set by the stages before.
import { PORT_N, PORT_NONE } from './ctx-k.mjs';
import { DROP_NONE, DROP_FALLS } from './features-k.mjs';
import { land_falls_site } from './streams.mjs';
import { land_draw_stream, land_lay_bridge } from './streams-draw.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { CW, CH } from './levels-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { TV_WATER, TV_DEEP, TV_GRASS, TV_PATH, TV_CLIFF, TV_SAND, TV_SCREE, TV_THICKET, TV_SCRUB } from './terrain-k.mjs';
import {
  FALLS_UP, FALLS_LIP, FALLS_CAP, SPRING_REACH, SPRING_SIDES, HOLLOW_REACH, BANK_NEAR, BANK_RIM_PASSES, PORT_HOLD, RUNS_CAP, RUN_TILES_CAP,
} from './window-k.mjs';

const SIDE_DX = Int8Array.of(1, -1, 0, 0);
const SIDE_DY = Int8Array.of(0, 0, 1, -1);

// ---- the foot of a stream's water ----

// The falls (R12): where the stream comes out of a south face, its water starts under the 2 face columns of the straight run nearest its
// port (the slot `falls`); no run: it
// starts at its port. Answers 1 with the foot (cell-local, the row may be above the cell) in win.foot, and notes the slot.
function falls_foot(C, win, p, ox, oy) {
  if (!C.sp_from_raised[p] || C.sp_drop[p] !== DROP_FALLS || C.sp_in_side[p] !== PORT_N) return false;
  if (!land_falls_site(win, ox, oy, ox + C.sp_in_off[p] + (C.sp_w_in[p] >> 1), win.wayups, win.gx0, win.gy0, win.site)) return false;
  const s = win.site;
  win.foot[0] = s[0] - ox;
  win.foot[1] = s[1] + FALLS_LIP - oy;
  const F = win.falls;
  if (F.n === FALLS_CAP) {
    win.over++;
    return true;
  }
  F.x[F.n] = win.gx0 + s[0];
  F.y[F.n] = win.gy0 + s[1];
  F.w[F.n] = 2;
  F.h[F.n] = 1;
  F.held[F.n] = s[3];
  F.run[F.n++] = s[2];
  return true;
}

// 1 when the tile (x, y) of the cell at (ox, oy) is a hollow: raised land within 2 tiles on 3 of its 4 sides.
function hollow(win, ox, oy, x, y) {
  let n = 0;
  for (let d = 0; d < 4; d++) {
    for (let r = 1; r <= HOLLOW_REACH; r++) {
      const X = ox + x + SIDE_DX[d] * r;
      const Y = oy + y + SIDE_DY[d] * r;
      if (X >= 0 && Y >= 0 && X < win.W && Y < win.H && win.raised[Y * win.W + X]) {
        n++;
        break;
      }
    }
  }
  return n >= SPRING_SIDES;
}

// 1 when (x, y) is a tile a spring may rise on: inside the cell's margin, no raised land, no water yet, and a hollow.
function spring_open(win, ox, oy, x, y) {
  if (x < 3 || y < 3 || x > CW - 4 || y > CH - 4) return false;
  const k = (oy + y) * win.W + ox + x;
  return !win.raised[k] && win.t[k] !== TV_WATER && hollow(win, ox, oy, x, y);
}

// The nearest hollow within SPRING_REACH of the bend, ring by ring in scan order, into win.foot; 0 when there is none.
function spring_ring(win, ox, oy, bx, by) {
  for (let r = 1; r <= SPRING_REACH; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !spring_open(win, ox, oy, bx + dx, by + dy)) continue;
        win.foot[0] = bx + dx;
        win.foot[1] = by + dy;
        return true;
      }
    }
  }
  return false;
}

// A spring (a stream that rises on low ground, not out of a face or a ravine) rises in a hollow: the bend itself, else the nearest tile
// within 7 of it with raised land on
// 3 of 4 sides within 2 tiles; none: it stays at its bend.
function spring_foot(C, win, p, ox, oy) {
  if (C.sp_in_side[p] !== PORT_NONE || C.sp_drop[p] !== DROP_NONE || !C.sp_source[p]) return false;
  const bx = C.sp_bend_x[p];
  const by = C.sp_bend_y[p];
  if (!win.raised[(oy + by) * win.W + ox + bx] && hollow(win, ox, oy, bx, by)) {
    win.foot[0] = bx;
    win.foot[1] = by;
    return true;
  }
  return spring_ring(win, ox, oy, bx, by);
}

// ---- the stretches ----

// Keeps the stretch of piece p just drawn (the route's tiles are C.dr_tiles[0 .. n)) for the fords.
function run_keep(C, win, p, n) {
  const R = win.runs;
  if (R.n === RUNS_CAP || R.ntiles + n > RUN_TILES_CAP) {
    win.over++;
    return;
  }
  R.p[R.n] = p;
  R.start[R.n] = R.ntiles;
  R.len[R.n++] = n;
  for (let k = 0; k < n; k++) R.tiles[R.ntiles++] = C.dr_tiles[k];
}

function draw_piece(C, win, p, i, j) {
  const ox = i * CW;
  const oy = j * CH;
  let up = 0;
  let has = false;
  if (falls_foot(C, win, p, ox, oy)) {
    has = true;
    up = FALLS_UP;
  } else has = spring_foot(C, win, p, ox, oy);
  const n = land_draw_stream(C, win, ox, oy, p, win.foot[0], win.foot[1], has, up);
  if (n > 0) run_keep(C, win, p, n);
}

function draw_cell(C, win, c, i, j) {
  for (let e = C.sp_by_start[c]; e < C.sp_by_start[c + 1]; e++) draw_piece(C, win, C.sp_by[e], i, j);
}

// ---- the banks ----

// What stands within a tile of a stream's water that is not grass, sand or scree, and any thicket or scrub within two, is grass (else the
// passes bite the stream's rim).
function bank_marks(win) {
  win.bank.fill(0);
  for (let k = 0; k < win.W * win.H; k++) {
    if (win.mask[k]) bank_round(win, k % win.W, (k / win.W) | 0);
  }
  for (let k = 0; k < win.W * win.H; k++) if (win.bank[k]) win.t[k] = TV_GRASS;
}

// Marks the tiles within BANK_NEAR of the water tile (x0, y0) that must be grass.
function bank_round(win, x0, y0) {
  for (let dy = -BANK_NEAR; dy <= BANK_NEAR; dy++) {
    for (let dx = -BANK_NEAR; dx <= BANK_NEAR; dx++) {
      if (x0 + dx < 0 || y0 + dy < 0 || x0 + dx >= win.W || y0 + dy >= win.H) continue;
      const j = (y0 + dy) * win.W + x0 + dx;
      if (bank_wants(win.t[j], Math.max(Math.abs(dx), Math.abs(dy)) <= 1)) win.bank[j] = 1;
    }
  }
}

// 1 when a tile of ground v beside a stream's water becomes grass: within a tile, all but sand and scree; farther, thicket and scrub.
function bank_wants(v, near) {
  if (v === TV_CLIFF || v === TV_WATER || v === TV_DEEP || v === TV_GRASS || v === TV_PATH) return false;
  return near ? v !== TV_SAND && v !== TV_SCREE : v === TV_THICKET || v === TV_SCRUB;
}

// 1 when the tile k lies in a 2 x 2 block of grass.
function grass_block(t, W, k) {
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      const b = k + oy * W + ox;
      if (t[b] === TV_GRASS && t[b + 1] === TV_GRASS && t[b + W] === TV_GRASS && t[b + W + 1] === TV_GRASS) return true;
    }
  }
  return false;
}

// A bit of grass on the rim with no 2 x 2 block of grass would make its own block by biting the water in the passes (minFeature): the rim
// is smoothed here instead, such a bit
// becomes water (twice over).
function rim_smooth(win) {
  for (let pass = 0; pass < BANK_RIM_PASSES; pass++) {
    const n = rim_bits(win);
    for (let h = 0; h < n; h++) {
      win.t[win.list[h]] = TV_WATER;
      win.mask[win.list[h]] = 1;
    }
  }
}

// The grass tiles beside a stream's water that lie in no 2 x 2 block of grass, into win.list; answers their count.
function rim_bits(win) {
  const { t, W, H, mask } = win;
  let n = 0;
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const k = y * W + x;
      if (t[k] !== TV_GRASS || !(mask[k - 1] || mask[k + 1] || mask[k - W] || mask[k + W]) || grass_block(t, W, k)) continue;
      win.list[n++] = k;
    }
  }
  return n;
}

// The water of a stream within PORT_HOLD tiles of a place edge is held (its port rows): no pass shaves it, so a stream never stops at the
// seam.
function port_hold(win) {
  win.hold.fill(0);
  for (let k = 0; k < win.W * win.H; k++) {
    if (!win.mask[k]) continue;
    const mx = (win.gx0 + (k % win.W)) % CW;
    const my = (win.gy0 + ((k / win.W) | 0)) % CH;
    if (mx < PORT_HOLD || mx >= CW - PORT_HOLD || my < PORT_HOLD || my >= CH - PORT_HOLD) win.hold[k] = 1;
  }
}

export function land_win_streams(C, win, X, Y) {
  win.mask.fill(0);
  win.runs.n = 0;
  win.runs.ntiles = 0;
  win.falls.n = 0;
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) draw_cell(C, win, land_cell_idx(X - HX + i, Y - HY + j), i, j);
  }
  bank_marks(win);
  rim_smooth(win);
  for (let b = 0; b < C.bl_n; b++) land_lay_bridge(C, win, b);
  port_hold(win);
}
