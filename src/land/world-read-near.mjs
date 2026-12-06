// The ways up near a world tile (reference gen7/place.mjs lines 1170-1179: wayupsNear and `wayups` of landOf).
// The reference finds a stair's way up on first read (findWayup is about 50 ms a stair, 7 s for the realm's 150: the first place waited
// on them all). wayupsNear(x, y) is the ways up of the stairs that could reach the tile: a stair's site lies from the cell west to the
// cell east of its cell, from its top row to the cell south of it, and the decor's zone round a way up is under 8 tiles; so the stairs
// of the cells round the tile's cell are asked, which is a superset of the ones that matter. The same tiles are answered as with the
// whole list.
// Its two Maps are arrays here: `by` (the stairs a cell asks, in the stairs' order) is a list a cell of the realm (L.near_start,
// L.near_list) and the lazy way up of a stair is a byte and two whole numbers a stair (L.wy_state, L.wy_x, L.wy_y); `here` (the answers
// a cell) is no cache here: the answer is read from the two arrays.
//   land_near_new(L)               the arrays of the land record, once
//   land_near_make(L)              the lists of the seed the record holds (land_of calls it); the way ups are found on first read
//   land_near_ways(L, gx, gy, out) the ways up of the stairs that could reach the tile, into out { n, x, y, w, h } (Int32Arrays of 64);
//                                  answers n. The tile's cell is its coordinates over the cell's size cut toward zero, as the
//                                  reference's; a tile whose cell is outside the realm answers none (the reference would answer the
//                                  stairs asked from the cells beyond the realm's edge: nothing reads there, the decor asks inside the
//                                  map)
//   land_near_all(L)               every way up of the realm in the stairs' order, into L.all { n, x, y, w, h } (made once a seed)
import { CW, CH } from './levels-k.mjs';
import { RW, RH, NR } from './realm-k.mjs';
import { STAIRS_CAP, STAIR_SOUTH } from './ctx-k.mjs';
import { WAYUP_W, WAYUP_H } from './window-k.mjs';
import { land_stair_wayup } from './ctx-ways.mjs';

const REACH_W = 2;          // a stair is asked from the cells two to the west and to the east of its own
const REACH_UP = 1;         // from one cell above it
const REACH_DOWN = 2;       // to two cells below it
const NEAR_PER_STAIR = (2 * REACH_W + 1) * (REACH_UP + REACH_DOWN + 1);
const WAYS_CAP = 64;        // the capacity of the record the decor gives (decor.mjs ways_new)
const WY_UNKNOWN = 0;
const WY_NONE = 1;
const WY_HAVE = 2;

export function land_near_new(L) {
  L.near_start = new Int32Array(NR + 1);
  L.near_fill = new Int32Array(NR);
  L.near_list = new Int32Array(STAIRS_CAP * NEAR_PER_STAIR);
  L.wy_state = new Uint8Array(STAIRS_CAP);
  L.wy_x = new Int32Array(STAIRS_CAP);
  L.wy_y = new Int32Array(STAIRS_CAP);
  L.wy_at = new Int32Array(2);
  L.near_over = 0;
  L.all = { n: 0 };
  for (const key of ['x', 'y', 'w', 'h']) L.all[key] = new Int32Array(STAIRS_CAP);
  L.all_made = 0;
}

// Calls fn(L, cell, i) for every cell of the realm that asks the south stair i.
function stair_cells(L, i, fn) {
  const C = L.C;
  for (let cy = C.st_ay[i] - REACH_UP; cy <= C.st_ay[i] + REACH_DOWN; cy++) {
    for (let cx = C.st_ax[i] - REACH_W; cx <= C.st_ax[i] + REACH_W; cx++) {
      if (cx >= 0 && cy >= 0 && cx < RW && cy < RH) fn(L, cy * RW + cx, i);
    }
  }
}

function count_cell(L, cell) {
  L.near_start[cell + 1]++;
}

function put_cell(L, cell, i) {
  L.near_list[L.near_start[cell] + L.near_fill[cell]++] = i;
}

export function land_near_make(L) {
  const C = L.C;
  L.near_start.fill(0);
  L.near_fill.fill(0);
  L.wy_state.fill(WY_UNKNOWN);
  L.all_made = 0;
  L.near_over = 0;
  for (let i = 0; i < C.st_n; i++) if (C.st_kind[i] === STAIR_SOUTH) stair_cells(L, i, count_cell);
  for (let c = 0; c < NR; c++) L.near_start[c + 1] += L.near_start[c];
  for (let i = 0; i < C.st_n; i++) if (C.st_kind[i] === STAIR_SOUTH) stair_cells(L, i, put_cell);
}

// Finds the way up of the stair i on first read; 1 when it has one (L.wy_x[i], L.wy_y[i]).
function wayup_of(L, i) {
  if (L.wy_state[i] === WY_UNKNOWN) {
    const has = land_stair_wayup(L.C, i, L.wy_at);
    L.wy_state[i] = has ? WY_HAVE : WY_NONE;
    L.wy_x[i] = L.wy_at[0];
    L.wy_y[i] = L.wy_at[1];
  }
  return L.wy_state[i] === WY_HAVE;
}

function way_push(out, x, y) {
  out.x[out.n] = x;
  out.y[out.n] = y;
  out.w[out.n] = WAYUP_W;
  out.h[out.n++] = WAYUP_H;
}

export function land_near_ways(L, gx, gy, out) {
  const cell = ((gy / CH) | 0) * RW + ((gx / CW) | 0);
  out.n = 0;
  if (gx <= -CW || gy <= -CH || gx >= RW * CW || gy >= RH * CH) return 0;
  for (let j = L.near_start[cell]; j < L.near_start[cell + 1]; j++) {
    const i = L.near_list[j];
    if (!wayup_of(L, i)) continue;
    if (out.n === WAYS_CAP) {
      L.near_over++;
      break;
    }
    way_push(out, L.wy_x[i], L.wy_y[i]);
  }
  return out.n;
}

export function land_near_all(L) {
  if (L.all_made === 1) return;
  L.all.n = 0;
  for (let i = 0; i < L.C.st_n; i++) if (wayup_of(L, i)) way_push(L.all, L.wy_x[i], L.wy_y[i]);
  L.all_made = 1;
}
