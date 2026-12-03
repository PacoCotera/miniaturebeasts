// Where a trail meets the edge of a cell, the anchor (reference gen7/place.mjs lines 777-813: the closure `anchor` of the cell's drawing,
// with its bank, its slide
// along the edge and its two stair cases), on the window's trail record win.tr.
//   land_win_anchor(C, win)   the tile where the trail meets the edge to the neighbour cell (win.tr.nx, win.tr.ny) on this cell's side
//   (win.tr.cx, win.tr.cy): answers 1
//                             with the world tile in win.tr.px, win.tr.py, or 0 where this side is raised land (no path there yet: art
//                             slot). A way up's foot the trail
//                             stems from is added to the stems (win.tr.sx, win.tr.sy), the top of a way up is flagged win.tr.ptop.
// The cell's own level win.tr.lc and the neighbour's win.tr.lo, and the edge's length win.tr.len, are set by the caller.
import { land_port_off, land_port_tiles, land_edge_idx } from './ctx-trails.mjs';
import { land_stair_wayup } from './ctx-ways.mjs';
import { RW } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { BL_T, BL_B, BL_2, land_win_foot, hard_ground } from './window-trails.mjs';
import { PAIR_K1, PAIR_K2, SLIDE_MIN, SLIDE_TAIL, BANK_WORST, BANK_GOOD } from './window-trails-k.mjs';


// ---- the slide along the edge ----

// 1 when the tile (gx, gy) is refused in the mode: -1 within 2 tiles of cliff and water, 0 water, cliff or thicket within the brush's box,
// else the ground as it was is
// water, cliff or thicket (a raised cell's port may lie on a free top).
function tile_refused(win, mode, gx, gy) {
  const x = gx - win.gx0;
  const y = gy - win.gy0;
  if (x < 0 || y < 0 || x >= win.W || y >= win.H) return false;
  const i = y * win.W + x;
  if (win.tr.lc > 0 && win.topfree[i]) return false;
  if (mode === -1) return win.bl[BL_2][i] === 1;
  if (mode === 0) return win.bl[BL_T][i] === 1;
  return hard_ground(win.ground[i]);
}

// The pair of the port at the slide s and the tile beyond it (the brush of a port reaches one tile into the south or east cell, laid from
// the north or west tile of the pair).
function pair_refused(C, win, mode, s) {
  const tr = win.tr;
  const out = win.pt;
  land_port_tiles(C, tr.cx, tr.cy, tr.nx, tr.ny, s, out);
  if (tile_refused(win, mode, out[0], out[1]) || tile_refused(win, mode, out[2], out[3])) return true;
  if (mode !== 1 && mode !== 2) return false;
  const across = tr.cx === tr.nx ? 1 : 0;
  const far = out[across] > out[across + 2] ? 0 : 2;
  const fx = out[far] + (across === 0 ? 1 : 0);
  const fy = out[far + 1] + (across === 1 ? 1 : 0);
  return tile_refused(win, mode, fx, fy);
}

// 1 when every tile the mode asks of the slide s is free: mode 1 the pairs at s, s - 1, s + 1 and s + 2, mode 2 those at s and s + 1, the
// rest the pair alone.
function slide_free(C, win, mode, s) {
  if (mode !== 1 && mode !== 2) return !pair_refused(C, win, mode, s);
  const ks = mode === 1 ? PAIR_K1 : PAIR_K2;
  for (let k = 0; k < ks.length; k++) if (pair_refused(C, win, mode, s + ks[k])) return false;
  return true;
}

// The port's tile at the slide s into win.tr.px, win.tr.py.
function port_at_slide(C, win, s) {
  const tr = win.tr;
  land_port_tiles(C, tr.cx, tr.cy, tr.nx, tr.ny, s, win.pt);
  tr.px = win.pt[0];
  tr.py = win.pt[1];
}

// Slide along the whole edge (+1, -1, +2, ...) to the first pair of tiles open on both sides (the same test from either place); else to the
// first pair that only walks.
function anchor_slide(C, win) {
  for (let mode = -1; mode < 4; mode++) {
    const s = slide_find(C, win, mode);
    if (s !== NO_SLIDE) {
      port_at_slide(C, win, s);
      return;
    }
  }
  port_at_slide(C, win, 0);
}

const NO_SLIDE = 1e9;

// 1 when the slide s is on the edge: a mode before the pinch keeps clear of both ends.
function slide_on_edge(tr, mode, s) {
  const at = tr.base + s;
  if (mode < 3 && (at < SLIDE_MIN || at > tr.len - SLIDE_TAIL)) return false;
  return at >= 0 && at <= tr.len - 1;
}

// The first slide (0, +1, -1, +2, ...) the mode finds free; NO_SLIDE where none.
function slide_find(C, win, mode) {
  if (slide_free(C, win, mode, 0)) return 0;
  for (let d = 1; d < win.tr.len; d++) {
    for (let q = 0; q < 2; q++) {
      const s = q === 0 ? d : -d;
      if (slide_on_edge(win.tr, mode, s) && slide_free(C, win, mode, s)) return s;
    }
  }
  return NO_SLIDE;
}

// ---- a bridge's bank ----

// The bank cell and the span cell of the bridge b's end e into win.tr.bx, by, sx2, sy2.
function bank_cells(C, b, e, tr) {
  const n = C.tr_br_n[b];
  const bank = e === 0 ? C.tr_br_a[b] : C.tr_br_b[b];
  const span = e === 0 ? C.tr_br_cells[b * 2] : C.tr_br_cells[b * 2 + n - 1];
  tr.bx = bank % RW;
  tr.by = (bank / RW) | 0;
  tr.qx = span % RW;
  tr.qy = (span / RW) | 0;
}

// How far along the bank's row the first dry brush lies at the slide s (the bank's row, from the edge of the bank into its cell): the
// depth, with the tile in win.tr.dx,
// win.tr.dy; -1 where the window ends first.
function bank_depth(C, win, b, e, s, bl) {
  const tr = win.tr;
  bank_cells(C, b, e, tr);
  const ix = tr.qx < tr.bx ? 1 : tr.qx > tr.bx ? -1 : 0;
  const iy = ix !== 0 ? 0 : tr.qy < tr.by ? 1 : -1;
  land_port_tiles(C, tr.bx, tr.by, tr.qx, tr.qy, s, win.pt);
  const reach = (ix ? CW : CH) - 4;
  for (let d = 0; d < reach; d++) {
    const gx = win.pt[0] + ix * d;
    const gy = win.pt[1] + iy * d;
    if (!inside_rim(win, gx - win.gx0, gy - win.gy0)) return -1;
    if (!bl[(gy - win.gy0) * win.W + gx - win.gx0]) {
      tr.dx = gx;
      tr.dy = gy;
      return d;
    }
  }
  return -1;
}

function inside_rim(win, x, y) {
  return x >= 1 && y >= 1 && x + 2 < win.W && y + 2 < win.H;
}

// The slide on which both banks of the bridge b have a dry brush, with the least of the larger depths (4 or less: that one), under the two
// masks in turn. Answers the
// slide in win.tr.bs and 1, or 0 where none.
function bank_slide(C, win, b) {
  win.tr.bscore = BANK_WORST;
  let found = 0;
  for (let m = 0; m < 2 && !found; m++) found = bank_slide_mask(C, win, b, m);
  return found;
}

// The slides under the mask m (BL_T, then BL_B): each that beats the score so far is kept in win.tr.bs, bm; answers 1 when one was kept.
function bank_slide_mask(C, win, b, m) {
  const tr = win.tr;
  const bl = win.bl[m === 0 ? BL_T : BL_B];
  let found = 0;
  for (let k = 0; k < 2 * tr.len && tr.bscore > BANK_GOOD; k++) {
    const s = k === 0 ? 0 : (k & 1) ? (k + 1) >> 1 : -(k >> 1);
    if (tr.base + s < SLIDE_MIN || tr.base + s > tr.len - SLIDE_TAIL) continue;
    const score = bank_score(C, win, b, s, bl);
    if (score < 0 || score >= tr.bscore) continue;
    tr.bscore = score;
    tr.bs = s;
    tr.bm = m;
    found = 1;
  }
  return found;
}

// The larger of the two banks' depths to a dry brush at the slide s; -1 where either has none.
function bank_score(C, win, b, s, bl) {
  const d0 = bank_depth(C, win, b, 0, s, bl);
  const d1 = bank_depth(C, win, b, 1, s, bl);
  return d0 < 0 || d1 < 0 ? -1 : Math.max(d0, d1);
}

// A bridge's bank: the port stays where the span meets it, the same row on both banks (the span is deep water, so a slide would only
// drift); where the bank's shore lies in
// from the edge, the trail meets it at the first dry brush along the port's row. The row is shared by both banks: of the rows along the
// edge (nearest the hashed one first)
// the one where the larger of the two banks' depths to a dry brush with its lane is least.
function anchor_bank(C, win, e) {
  const tr = win.tr;
  const b = C.tr_bb_br[e];
  port_at_slide(C, win, 0);
  if (!bank_slide(C, win, b)) return;
  const mine = C.tr_br_a[b] === tr.cy * RW + tr.cx ? 0 : 1;
  bank_depth(C, win, b, mine, tr.bs, win.bl[tr.bm === 0 ? BL_T : BL_B]);
  tr.px = tr.dx;
  tr.py = tr.dy;
}

// ---- the stairs ----

// The last stair of the realm whose A cell is (ax, ay) and whose edge is south (1) or east (0): the reference keeps them in a map by that
// key, the last set stays.
function stair_find(C, ax, ay, south) {
  let found = -1;
  for (let i = 0; i < C.st_n; i++) if (C.st_ax[i] === ax && C.st_ay[i] === ay && C.st_south[i] === south) found = i;
  return found;
}

// This cell is the stair's high side: the trail meets the way up's top, 3 rows above its lip (a raised top: the path is laid on it by the
// tops).
function anchor_high(C, win) {
  const tr = win.tr;
  const i = tr.cx === tr.nx && tr.cy < tr.ny ? stair_find(C, tr.cx, tr.cy, 1) : -1;
  if (i < 0 || !land_stair_wayup(C, i, win.wu)) return false;
  tr.px = win.wu[0];
  tr.py = win.wu[1] - 2;
  tr.ptop = 1;
  return true;
}

// This cell is a stair's low side: the trail meets the way up's foot (and its stem from the cut, where the foot lies 3 rows under it), else
// the port.
function anchor_low(C, win) {
  const tr = win.tr;
  const vertical = tr.cx === tr.nx;
  const upper = vertical ? tr.cy < tr.ny : tr.cx < tr.nx;
  const ax = upper ? tr.cx : tr.nx;
  const ay = upper ? tr.cy : tr.ny;
  const i = stair_find(C, ax, ay, vertical ? 1 : 0);
  if (i >= 0 && land_stair_wayup(C, i, win.wu)) {
    const wx = win.wu[0];
    const wy = win.wu[1];
    land_win_foot(win, wx, wy, 2);
    tr.px = win.foot[0];
    tr.py = win.foot[1];
    if (tr.py === wy + 3) stem_add(win, wx, wy);
    return;
  }
  port_at_slide(C, win, 0);
}

function stem_add(win, x, y) {
  const tr = win.tr;
  tr.sx[tr.nstem] = x;
  tr.sy[tr.nstem++] = y;
}

export function land_win_anchor(C, win) {
  const tr = win.tr;
  tr.ptop = 0;
  tr.len = tr.nx !== tr.cx ? CH : CW;
  tr.base = land_port_off(C, tr.cx, tr.cy, tr.nx, tr.ny);
  if (tr.lc === tr.lo) {
    const e = land_edge_idx(tr.cx, tr.cy, tr.nx, tr.ny);
    if (C.tr_bk[e]) anchor_bank(C, win, e);
    else anchor_slide(C, win);
    return 1;
  }
  if (tr.lc > tr.lo) return anchor_high(C, win) ? 1 : 0;
  anchor_low(C, win);
  return 1;
}
