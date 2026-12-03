// A window's trails, the first part (reference gen7/place.mjs lines 731-766 and 849-866): the masks every trail is routed by, the brush a
// trail is painted
// with, and the foot of a way up. The cells' drawing is window-trails-cell.mjs.
//   land_win_trail_masks(win)           the terrain before any trail (win.ground), the six masks of the ground a trail may not use, the
//   raised tops free
//                                       for a trail (win.topfree)
//   land_win_top_masks(win)             the same five masks as a raised cell sees them: the free tops are open (made once for a window)
//   land_win_paint(C, win, x, y, clear) the 2 x 2 brush at the window tile (x, y): a lane of grass 1 tile each side: path meets grass only;
//   a wider lane wiped
//                                       the ground in the middle of trail cells; a trail over a stream's water is a ford (F6); the ford and
//                                       the bridge are never
//                                       laid over. `clear` lets it cut thicket
//   land_win_lay_top(win, x, y)         the brush on a raised top: the tile stays cliff and the trail's top is marked (win.pathtop)
//   land_win_foot(win, x, y, w)         where the trail meets a way up's foot (the way up's world tile, w wide): into win.foot
//   land_win_tile(win, i)               the terrain at the window index i, 0 outside the window (the reference reads past the array's ends
//   and gets nothing)
// The masks are win.bl[BL_*] (1 on a tile where a brush is refused): BL_ANY refuses water, cliff and thicket within the 4 x 4 box; BL_T not
// thicket; BL_B water,
// deep water and cliff under the 2 x 2 brush alone; BL_C cliff under the brush; BL_2 water, deep water and cliff within 2 tiles.
import { MW, MH, ATLAS } from './realm-k.mjs';
import { NC } from './region-k.mjs';
import {
  TV_DEEP, TV_WATER, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, TV_SAND, TV_SCRUB, TV_LITTER, TV_SCREE, TV_FORD, TV_BRIDGE,
} from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { TOP_BOX, FOOT_COUNT, FOOT_DX, FOOT_DY } from './window-trails-k.mjs';

export const BL_ANY = 0;
export const BL_T = 1;
export const BL_B = 2;
export const BL_C = 3;
export const BL_2 = 4;

export function land_win_tile(win, i) {
  return i >= 0 && i < win.t.length ? win.t[i] : 0;
}

function on_rim(win, x, y) {
  return x < 1 || y < 1 || x + 2 >= win.W || y + 2 >= win.H;
}

// The 4 x 4 box round the brush at (x, y): bit 1 where water, cliff or thicket stands, bit 2 where water or cliff stands, bit 4 where the
// ground is not all grass.
function box_flags(win, x, y) {
  let hard = on_rim(win, x, y);
  let hard_t = hard;
  let soft = 0;
  for (let dy = -1; dy <= 2; dy++) {
    for (let dx = -1; dx <= 2; dx++) {
      const v = land_win_tile(win, (y + dy) * win.W + x + dx);
      if (v === TV_WATER || v === TV_CLIFF) {
        hard = true;
        hard_t = true;
      } else if (v === TV_THICKET) hard = true;
      if (v !== TV_GRASS) soft = 1;
    }
  }
  return (hard ? 1 : 0) | (hard_t ? 2 : 0) | (soft ? 4 : 0);
}

// The 2 x 2 brush alone: bit 1 where water, deep water or cliff lies under it (or the rim), bit 2 where cliff does.
function brush_flags(win, x, y) {
  if (on_rim(win, x, y)) return 3;
  let wet = false;
  let cliff = false;
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const v = win.t[(y + dy) * win.W + x + dx];
      if (v === TV_WATER || v === TV_DEEP || v === TV_CLIFF) wet = true;
      if (v === TV_CLIFF) cliff = true;
    }
  }
  return (wet ? 1 : 0) | (cliff ? 2 : 0);
}

// 1 when water, deep water or cliff lies within 2 tiles of the brush (the box from 2 before to 3 after it), or `hard` already holds.
function far_blocked(win, x, y, hard) {
  if (hard) return true;
  for (let dy = -2; dy <= 3; dy++) {
    for (let dx = -2; dx <= 3; dx++) {
      const v = land_win_tile(win, (y + dy) * win.W + x + dx);
      if (v === TV_WATER || v === TV_DEEP || v === TV_CLIFF) return true;
    }
  }
  return false;
}

// The raised tiles whose 6 x 6 box (the 2 x 2 brush and 2 tiles round it) is all raised land: a trail runs over such a top as over low
// land.
function top_free(win) {
  const { W, H, ps } = win;
  const P = W + 1;
  win.topfree.fill(0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) ps[(y + 1) * P + x + 1] = win.raised[y * W + x] + ps[y * P + x + 1] + ps[(y + 1) * P + x] - ps[y * P + x];
  }
  for (let y = 2; y + 3 < H; y++) {
    for (let x = 2; x + 3 < W; x++) {
      const box = ps[(y + 4) * P + x + 4] - ps[(y - 2) * P + x + 4] - ps[(y + 4) * P + x - 2] + ps[(y - 2) * P + x - 2];
      if (box === TOP_BOX) win.topfree[y * W + x] = 1;
    }
  }
}

export function land_win_trail_masks(win) {
  win.ground.set(win.t);
  for (let y = 0; y < win.H; y++) {
    for (let x = 0; x < win.W; x++) {
      const i = y * win.W + x;
      const wide = box_flags(win, x, y);
      const brush = brush_flags(win, x, y);
      win.bl[BL_ANY][i] = wide & 1;
      win.bl[BL_T][i] = (wide >> 1) & 1;
      win.rough[i] = (wide >> 2) & 1;
      win.bl[BL_B][i] = brush & 1;
      win.bl[BL_C][i] = (brush >> 1) & 1;
      win.bl[BL_2][i] = far_blocked(win, x, y, wide & 1) ? 1 : 0;
    }
  }
  top_free(win);
  win.tr.tready = 0;
}

export function land_win_top_masks(win) {
  if (win.tr.tready) return;
  for (let k = 0; k < win.bl.length; k++) {
    win.tbl[k].set(win.bl[k]);
    for (let i = 0; i < win.W * win.H; i++) if (win.topfree[i]) win.tbl[k][i] = 0;
  }
  win.tr.tready = 1;
}

// ---- the brush ----

export function land_win_lay_top(win, x, y) {
  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = 0; dx <= 1; dx++) {
      const k = (y + dy) * win.W + x + dx;
      if (x + dx >= 0 && y + dy >= 0 && x + dx < win.W && y + dy < win.H && win.raised[k]) win.pathtop[k] = 1;
    }
  }
}

// 1 when the world tile is on the ford of a map cell. A literal copy of the reference's reading: the cell is the tile's place cut toward
// zero, its region the
// atlas slot of that cell, the cell's place in the region its remainder; a place outside the realm has none.
function ford_at(C, gx, gy) {
  const cx = (gx / CW) | 0;
  const cy = (gy / CH) | 0;
  const s = ((cy / MH) | 0) * ATLAS + ((cx / MW) | 0);
  const c = (cy % MH) * MW + (cx % MW);
  const G = s >= 0 && s < ATLAS * ATLAS ? C.W.regions[s] : null;
  return G !== null && c >= 0 && c < NC && G.ford[c] === 1;
}

// What the brush does to the tile k: its 2 x 2 is the lane, the tile one outside it is cleared to grass.
function brush_tile(C, win, k, gx, gy, clear) {
  const v = win.t[k];
  if (v === TV_WATER) {
    if (win.mask[k]) win.t[k] = TV_FORD;
    else if (ford_at(C, gx, gy)) win.t[k] = TV_GRASS;
  } else if (v !== TV_FORD && v !== TV_BRIDGE && v !== TV_CLIFF && (clear || v !== TV_THICKET)) win.t[k] = TV_PATH;
}

function side_tile(win, k, clear) {
  const v = win.t[k];
  if (v === TV_SAND || v === TV_SCRUB || (v >= TV_LITTER && v <= TV_SCREE) || (clear && v === TV_THICKET)) win.t[k] = TV_GRASS;
}

// 1 when the brush at (x, y) lies on a free top of a raised cell: the path is laid on the top alone.
function on_free_top(win, x, y) {
  if (!win.tr.top || x < 0 || y < 0 || x >= win.W || y >= win.H) return false;
  return win.topfree[y * win.W + x] === 1;
}

export function land_win_paint(C, win, x, y, clear) {
  if (on_free_top(win, x, y)) {
    land_win_lay_top(win, x, y);
    return;
  }
  for (let dy = -1; dy <= 2; dy++) {
    for (let dx = -1; dx <= 2; dx++) paint_tile(C, win, x + dx, y + dy, dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1, clear);
  }
}

// One tile of the brush's 4 x 4 (inside the window): the 2 x 2 in the middle is the lane, the ring round it is cleared.
function paint_tile(C, win, X, Y, middle, clear) {
  if (X < 0 || Y < 0 || X >= win.W || Y >= win.H) return;
  const k = Y * win.W + X;
  if (!middle) {
    side_tile(win, k, clear);
    return;
  }
  win.lane[k] = 1;
  brush_tile(C, win, k, win.gx0 + X, win.gy0 + Y, clear);
}

// ---- the foot of a way up ----

// The way up's own foot: the brush 2 rows below the cut, dry from 2 rows above to 3 below and one column each side of the way up's width.
function foot_dry(win, wx, wy, w) {
  const x = wx - win.gx0;
  const y = wy - win.gy0;
  if (x < 2 || y < 3 || x + 4 >= win.W || y + 4 >= win.H || win.bl[BL_B][y * win.W + x]) return false;
  for (let dy = -2; dy <= 3; dy++) {
    for (let dx = -1; dx <= w; dx++) if (hard_ground(win.ground[(y + dy) * win.W + x + dx])) return false;
  }
  return true;
}

export function hard_ground(v) {
  return v === TV_WATER || v === TV_DEEP || v === TV_THICKET || v === TV_CLIFF;
}

// Where the trail meets a way up's foot: the brush 2 rows below the lip (one row of grass between it and the lip), at the way up's column
// or up to 2 columns off it, on the first
// spot clear of water, thicket and raised land (a pond or a cliff beside the foot would make the settle drop the path); the open spot
// first, then one that only clears with the
// thicket cut, then the brush's own tiles dry. First the path runs into the cut itself with no grass row between: a stem of brush from the
// row right under the cut down to this
// anchor, the trail leaves it 2 rows under the face (two rows of grass, never one, beside the cliff).
export function land_win_foot(win, wx, wy, w) {
  if (foot_dry(win, wx, wy + 3, w)) {
    win.foot[0] = wx;
    win.foot[1] = wy + 3;
    return;
  }
  for (let m = 0; m < 3; m++) {
    const f = foot_spot(win, wx, wy, win.bl[m === 0 ? BL_ANY : m === 1 ? BL_T : BL_B]);
    if (f >= 0) {
      win.foot[0] = wx + FOOT_DX[f];
      win.foot[1] = wy + FOOT_DY[f];
      return;
    }
  }
  win.foot[0] = wx;
  win.foot[1] = wy + 2;
}

// The first of the foot's spots the mask bl leaves open (inside the window's rim); -1 where none.
function foot_spot(win, wx, wy, bl) {
  for (let f = 0; f < FOOT_COUNT; f++) {
    const x = wx + FOOT_DX[f] - win.gx0;
    const y = wy + FOOT_DY[f] - win.gy0;
    if (x >= 1 && y >= 1 && x + 2 < win.W && y + 2 < win.H && !bl[y * win.W + x]) return f;
  }
  return -1;
}
