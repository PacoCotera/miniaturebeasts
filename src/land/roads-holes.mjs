// The land's own spots and the holes they fill: the places' walk from the nearest destination, kept as destinations are added; while a
// walkable place is farther than REACH_FILL the best spot
// within two cells of the farthest place becomes a destination of its own (a 'reach' one), joined to the trail by a branch where one
// fits.
import { P, HOLE_ROUNDS, HASH_HOLE, LAND_POND, LAND_WOOD, DK_REACH, FK_LAND } from './roads-k.mjs';
import { SP_POND, SP_BEND, SP_CLIFF, SP_HOLLOW, SP_TREE, SP_OPEN } from './roads-k.mjs';
import { HEART_OVERHANG, HEART_BED, HEART_HERD } from './features-k.mjs';
import { rim_of, deep_water, road_h32 } from './roads-ctx.mjs';
import { push_dest, mark_dest } from './roads-dest.mjs';
import { join_dest } from './roads-branch.mjs';
import { nb_at } from './features-grid.mjs';

function can_step(R, u, n) {
  if (!R.walk[n] || deep_water(R, n)) return false;
  return R.level[n] === R.level[u] || (n === u + R.rw && R.stair_up[u]) || (n === u - R.rw && R.stair_up[n]);
}

// Spreads the walk from the cells in R.q_cell[0 .. qn): each cell is relaxed only where a destination is nearer.
function reach_spread(R, qn0) {
  let qn = qn0;
  for (let h = 0; h < qn; h++) {
    const u = R.q_cell[h];
    const nd = R.reach[u] + 1;
    for (let k = 0; k < 4; k++) {
      const n = nb_at(R, u, k);
      if (n < 0 || !(R.reach[n] < 0 || nd < R.reach[n]) || !can_step(R, u, n)) continue;
      R.reach[n] = nd;
      R.q_cell[qn++] = n;
    }
  }
}

// reachAdd: the cells at 0, then the walk.
export function reach_add(R, cells, n) {
  let qn = 0;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if ((R.walk[c] || R.baxis[c]) && R.reach[c] !== 0) {
      R.reach[c] = 0;
      R.q_cell[qn++] = c;
    }
  }
  reach_spread(R, qn);
}

function bend_at(R, c) {
  const s = R.st_at[c];
  if (s < 0) return false;
  const w = R.F.w;
  const i = R.st_i[c];
  if (i === 0 || i >= w.st_count[s] - 1) return false;
  const a = w.st_cells[w.st_start[s] + i - 1];
  const n = w.st_cells[w.st_start[s] + i + 1];
  return a % R.rw !== n % R.rw && ((a / R.rw) | 0) !== ((n / R.rw) | 0);
}

function pond_beside(R, c) {
  for (let k = 0; k < 4; k++) {
    const n = nb_at(R, c, k);
    if (n >= 0 && R.land[n] === LAND_POND) return true;
  }
  return false;
}

// The number of the eight neighbours higher than the cell.
function higher_around(R, c) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const m = c + dy * R.rw + dx;
      if ((dx || dy) && m >= 0 && m < R.nr && R.e[m] > R.e[c]) n++;
    }
  }
  return n;
}

// The score and the heart of a cell off the plain ground rules (a hollow, a lone tree on a rise, meadow).
function plain_spot(R, c) {
  if (higher_around(R, c) >= 7) {
    R.sp_sc = 36;
    R.sp_heart = HEART_BED;
  } else if (R.land[c] === LAND_WOOD && R.level[c]) {
    R.sp_sc = 30;
    R.sp_heart = HEART_BED;
  } else if (R.land[c] === 0) R.sp_sc = 10;
}

// spot(c): the land's own best spot at the cell, its score in R.sp_sc and its heart in R.sp_heart.
export function spot_of(R, c) {
  R.sp_sc = 0;
  R.sp_heart = HEART_HERD;
  if (R.land[c] === 0 && pond_beside(R, c)) R.sp_sc = 50;
  else if (bend_at(R, c)) R.sp_sc = 40;
  else if (c + R.rw < R.nr && R.level[c] && !R.level[c + R.rw] && R.walk[c + R.rw]) {
    R.sp_sc = 38;
    R.sp_heart = HEART_OVERHANG;
  } else plain_spot(R, c);
  if (R.side[c]) R.sp_sc += 3;
}

// The spot's name, by its score as the reference words it.
function spot_name(sc) {
  if (sc >= 50) return SP_POND;
  if (sc >= 40) return SP_BEND;
  if (sc >= 38) return SP_CLIFF;
  if (sc >= 36) return SP_HOLLOW;
  return sc >= 30 ? SP_TREE : SP_OPEN;
}

function hole_skip(R, c, f, gap) {
  if (!R.walk[c] || R.ford[c] || R.land[c] === LAND_POND || !R.comp[c]) return true;
  if (R.level[c] !== R.level[f] || rim_of(R, c) < P.SHORE_IN) return true;
  return gap === 1 ? R.is_dest[c] === 1 : R.near3[c] === 1;
}

function hole_try(R, c, f, gap, dx, dy) {
  if (hole_skip(R, c, f, gap)) return;
  spot_of(R, c);
  const key = R.sp_sc * 100000 - (Math.abs(dx) + Math.abs(dy)) * 1000 - (road_h32(R.seed, c, HASH_HOLE) & 255);
  if (R.hb_has && key <= R.hb_key) return;
  R.hb_has = 1;
  R.hb_c = c;
  R.hb_key = key;
  R.hb_heart = R.sp_heart;
  R.hb_spot = spot_name(R.sp_sc);
}

// The best spot within two cells of f, standing gap cells from other destinations.
function hole_best(R, f, gap) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = (f % R.rw) + dx;
      const y = ((f / R.rw) | 0) + dy;
      if (x >= 0 && y >= 0 && x < R.rw && y < R.rh) hole_try(R, y * R.rw + x, f, gap, dx, dy);
    }
  }
}

// The farthest walkable place from a destination (the lowest cell on a tie); -1 where there is none. Its distance is in R.hole_d.
function farthest_place(R) {
  let f = -1;
  let fd = -1;
  for (let i = 0; i < R.nplaces; i++) {
    const c = R.places[i];
    const d = R.reach[c] < 0 ? 9999 : R.reach[c];
    if (d > fd) {
      fd = d;
      f = c;
    }
  }
  R.hole_d = fd;
  return f;
}

// One round: fills the hole at f with a destination, or marks f reached where nothing fits. Answers 0 when the holes are filled.
function fill_hole(R, f) {
  R.hb_has = 0;
  hole_best(R, f, P.DEST_GAP);
  if (!R.hb_has) hole_best(R, f, 1);
  if (!R.hb_has && !R.is_dest[f]) {
    R.hb_has = 1;
    R.hb_c = f;
    R.hb_heart = HEART_HERD;
    R.hb_spot = SP_OPEN;
  }
  if (!R.hb_has) {
    R.reach[f] = 0;
    return;
  }
  const d = push_dest(R, DK_REACH, R.hb_c, FK_LAND, 0, R.hb_heart);
  if (d < 0) return;
  R.d_spot[d] = R.hb_spot;
  mark_dest(R, R.hb_c);
  R.stats.holesFilled++;
  join_dest(R, d);
  R.one[0] = R.hb_c;
  reach_add(R, R.one, 1);
}

// A stair's upper cell with low ground south of it.
function stairs_up(R) {
  for (let c = 0; c < R.nr; c++) if (R.stair[c] && R.level[c] && c + R.rw < R.nr && !R.level[c + R.rw]) R.stair_up[c] = 1;
}

// Which stream a cell is on and where in it (a cell on two streams belongs to the later one, as the reference's Map keeps it).
function stream_tables(R) {
  const w = R.F.w;
  for (let i = 0; i < w.nstreams; i++) {
    for (let j = 0; j < w.st_count[i]; j++) {
      R.st_at[w.st_cells[w.st_start[i] + j]] = i;
      R.st_i[w.st_cells[w.st_start[i] + j]] = j;
    }
  }
}

// The places (walkable, not ford, of the main part) and the stairs up, then the walk from the destinations so far.
export function reach_start(R) {
  R.nplaces = 0;
  for (let c = 0; c < R.nr; c++) if (R.walk[c] && !R.ford[c] && R.comp[c]) R.places[R.nplaces++] = c;
  stairs_up(R);
  stream_tables(R);
  reach_add(R, R.d_c, R.nd);
  for (let i = 0; i < R.nd; i++) mark_dest(R, R.d_c[i]);
}

// Holes are filled while a walkable place is farther than REACH_FILL places' walk from a destination.
export function fill_holes(R) {
  for (let round = 0; round < HOLE_ROUNDS; round++) {
    const f = farthest_place(R);
    if (R.hole_d <= P.REACH_FILL) break;
    fill_hole(R, f);
  }
  R.stats.edgesProbed = R.nprobed;
}
