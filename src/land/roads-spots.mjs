// Something beside the trail (R1): walking the trail, no stretch of TRAIL_RUN + 1 places goes by with no destination within one place of
// the path. A stretch that does gets one of the land's own
// spots at its middle, on the trail or one cell beside it (a short branch joins it): the spot the land gives a reason for first (a pond
// edge, a stream bend, a cove shore, a cliff's foot), the open
// ground only where it gives none.
import { P, SPOT_ROUNDS, HASH_SPOT, LAND_POND, LK_DEST, DK_REACH, DK_SHORE, DK_BEND, DK_CLIFF } from './roads-k.mjs';
import { FK_LAND, FK_MARSH, FK_SEA } from './roads-k.mjs';
import { SP_POND, SP_BEND, SP_CLIFF, SP_HOLLOW, SP_TREE, SP_OPEN, SP_COVE } from './roads-k.mjs';
import { FK_STREAM, FK_ESC, HEART_HERD } from './features-k.mjs';
import { graph_build } from './roads-graph.mjs';
import { rim_of, deep_water, road_h32 } from './roads-ctx.mjs';
import { push_dest, mark_dest } from './roads-dest.mjs';
import { branch_to } from './roads-branch.mjs';
import { ok_path } from './roads-step.mjs';
import { list_add } from './roads-lists.mjs';
import { spot_of, reach_add } from './roads-holes.mjs';
import { nb_at } from './features-grid.mjs';

export function cov_add(R, c) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = (c % R.rw) + dx;
      const y = ((c / R.rw) | 0) + dy;
      if (x >= 0 && y >= 0 && x < R.rw && y < R.rh) R.cov[y * R.rw + x] = 1;
    }
  }
}

function in_u(R, c) {
  return !R.cov[c] && !R.skip[c];
}

// The breadth-first walk over the trail graph from s through cells still in U; the last cell reached in R.far_end, the count in R.far_n,
// R.pv2 and R.q2 filled (see clear_far).
function farthest(R, g, s) {
  let qn = 1;
  R.q2[0] = s;
  R.pv2[s] = -1;
  for (let h = 0; h < qn; h++) {
    const u = R.q2[h];
    for (let k = 0; k < g.deg[u]; k++) {
      const n = g.nbr[u * 4 + k];
      if (R.pv2[n] !== -2 || !in_u(R, n)) continue;
      R.pv2[n] = u;
      R.q2[qn++] = n;
    }
  }
  R.far_end = R.q2[qn - 1];
  R.far_n = qn;
}

function clear_far(R) {
  for (let i = 0; i < R.far_n; i++) R.pv2[R.q2[i]] = -2;
}

// The longest stretch of one part of the uncovered trail, into R.path (its count in R.path_n); 0 where no
// part has more than TRAIL_RUN places.
function find_stretch(R, g) {
  R.seen_u.fill(0);
  for (let s = 0; s < R.nr; s++) {
    if (g.deg[s] === 0 || !in_u(R, s) || R.seen_u[s]) continue;
    farthest(R, g, s);
    for (let i = 0; i < R.far_n; i++) R.seen_u[R.q2[i]] = 1;
    const big = R.far_n > P.TRAIL_RUN;
    const end = R.far_end;
    clear_far(R);
    if (!big) continue;
    farthest(R, g, end);
    let n = 0;
    for (let v = R.far_end; v !== -1; v = R.pv2[v]) R.path[n++] = v;
    clear_far(R);
    if (n > P.TRAIL_RUN) return n;
  }
  return 0;
}

function water_around(R, c) {
  let w = 0;
  R.tsp_wb = -1;
  for (let k = 0; k < 4; k++) {
    const n = nb_at(R, c, k);
    if (n >= 0 && deep_water(R, n)) {
      w++;
      R.tsp_wb = R.body_at[n];
    }
  }
  return w;
}

function set_tspot(R, kind, spot, fk, fn) {
  R.tsp_kind = kind;
  R.tsp_spot = spot;
  R.tsp_fk = fk;
  R.tsp_fn = fn;
}

// The reach spot's name by its score (the reference's: a cliff's foot from 38, a hollow from 36, a tree on a rise from 30).
function reach_spot(b) {
  if (b >= 38) return SP_CLIFF;
  if (b >= 36) return SP_HOLLOW;
  return b >= 30 ? SP_TREE : SP_OPEN;
}

// The land's own spot at c, as a destination's kind, name and feature: R.tsp_*.
export function tspot(R, c) {
  spot_of(R, c);
  R.tsp_sc = R.sp_sc;
  R.tsp_heart = R.sp_heart;
  const b = R.sp_sc - (R.side[c] ? 3 : 0);
  if (b >= 50) return set_tspot(R, DK_SHORE, SP_POND, FK_MARSH, 0);
  if (b >= 40) return set_tspot(R, DK_BEND, SP_BEND, FK_STREAM, R.st_at[c]);
  if (water_around(R, c) === 1 && !R.ford[c]) {
    R.tsp_sc = 45;
    R.tsp_heart = HEART_HERD;
    if (R.tsp_wb < 0) return set_tspot(R, DK_SHORE, SP_COVE, FK_SEA, 0);
    return set_tspot(R, DK_SHORE, SP_COVE, R.F.w.body_kind[R.tsp_wb], R.tsp_wb);
  }
  if (b >= 38 && b < 40 && R.face_esc[c] >= 0) return set_tspot(R, DK_CLIFF, SP_CLIFF, FK_ESC, R.face_esc[c]);
  return set_tspot(R, DK_REACH, reach_spot(b), FK_LAND, 0);
}

// Whether a cell beside the path is no place for a spot.
function spot_skip(R, c, p, gap, inMin) {
  if (!R.walk[c] || R.ford[c] || R.land[c] === LAND_POND || !R.comp[c] || deep_water(R, c)) return true;
  if (R.level[c] !== R.level[p] || rim_of(R, c) < inMin) return true;
  return gap === 1 ? R.is_dest[c] === 1 : R.near3[c] === 1;
}

function keep_best(R, c, key, n) {
  R.best_has = 1;
  R.best_c = c;
  R.best_key = key;
  R.best_kind = R.tsp_kind;
  R.best_spot = R.tsp_spot;
  R.best_fk = R.tsp_fk;
  R.best_fn = R.tsp_fn;
  R.best_heart = R.tsp_heart;
  R.best_n = n;
  for (let i = 0; i < n; i++) R.best_cells[i] = R.bt_cells[i];
}

// The cell c beside (or on) the path cell p at index i of a path of L: with its branch if it is off the trail; kept if
// it is the best so far.
function spot_try(R, g, c, p, i, L) {
  let n = 0;
  if (!g.on[c]) {
    n = branch_to(R, c, g.on, 2);
    if (n < 2 || !ok_path(R, R.bt_cells, 0, n)) return;
  }
  tspot(R, c);
  const key = R.tsp_sc * 100000 - Math.abs(i - (L >> 1)) * 1000 - (n > 0 ? 300 : 0) - (road_h32(R.seed, c, HASH_SPOT) & 255);
  if (!R.best_has || key > R.best_key) keep_best(R, c, key, n);
}

function spot_window(R, g, i, L, gap, inMin) {
  const p = R.path[i];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = (p % R.rw) + dx;
      const y = ((p / R.rw) | 0) + dy;
      if (x < 0 || y < 0 || x >= R.rw || y >= R.rh) continue;
      const c = y * R.rw + x;
      if (!spot_skip(R, c, p, gap, inMin)) spot_try(R, g, c, p, i, L);
    }
  }
}

// The seven passes over the stretch, as the reference lists them: the middle third, the middle two thirds, the whole but its ends, then
// one cell from another destination, then nearer the coast's edge.
function window_of(R, wk, L) {
  R.w_lo = 0;
  R.w_hi = L - 1;
  R.w_gap = 1;
  R.w_in = P.SHORE_IN;
  if (wk === 0) {
    R.w_lo = (L / 3) | 0;
    R.w_hi = Math.ceil((2 * L) / 3);
  } else if (wk === 1) {
    R.w_lo = (L / 6) | 0;
    R.w_hi = Math.ceil((5 * L) / 6);
  } else if (wk === 2) {
    R.w_lo = 1;
    R.w_hi = L - 2;
  } else if (wk === 3) {
    R.w_lo = 1;
    R.w_hi = L - 2;
  }
  if (wk <= 2) R.w_gap = P.DEST_GAP;
  if (wk === 5) R.w_in = 2;
  if (wk === 6) R.w_in = 1;
}

// The best spot for a stretch of L places in R.path: R.best_has says whether there is one.
function pick_spot(R, g, L) {
  R.best_has = 0;
  for (let wk = 0; wk < 7; wk++) {
    window_of(R, wk, L);
    const hi = Math.min(L - 1, R.w_hi);
    for (let i = Math.max(0, R.w_lo); i <= hi; i++) spot_window(R, g, i, L, R.w_gap, R.w_in);
    if (R.best_has && (R.best_kind !== DK_REACH || wk >= 2)) break;
  }
}

function add_spot(R) {
  const d = push_dest(R, R.best_kind, R.best_c, R.best_fk, R.best_fn, R.best_heart);
  if (d < 0) return;
  R.d_spot[d] = R.best_spot;
  R.d_along[d] = 1;
  mark_dest(R, R.best_c);
  cov_add(R, R.best_c);
  R.one[0] = R.best_c;
  reach_add(R, R.one, 1);
  R.stats.trailSpots++;
  if (R.best_kind !== DK_REACH) R.stats.trailSpotsTied++;
  if (R.best_n === 0) return;
  list_add(R, R.best_cells, R.best_n, true, LK_DEST);
  for (let i = 0; i < R.best_n; i++) R.on_arr[R.best_cells[i]] = 1;
  R.d_branch[d] = 1;
  R.stats.destBranches++;
}

// What the land ties a spot to: the tables of which stream, body and escarpment's foot a cell is.
export function spots_start(R) {
  const w = R.F.w;
  R.body_at.fill(-1);
  R.face_esc.fill(-1);
  for (let b = 0; b < w.nbodies; b++) for (let i = 0; i < w.body_count[b]; i++) R.body_at[w.body_cells[w.body_start[b] + i]] = b;
  for (let e = 0; e < R.F.nesc; e++) for (let j = 0; j < R.F.es_south[e]; j++) R.face_esc[R.F.es_faces[R.F.es_face_start[e] + j]] = e;
  for (let i = 0; i < R.nd; i++) cov_add(R, R.d_c[i]);
}

export function make_spots(R) {
  for (let round = 0; round < SPOT_ROUNDS; round++) {
    const g = graph_build(R.g, R.rw, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
    R.path_n = find_stretch(R, g);
    R.hw_path = Math.max(R.hw_path, R.path_n);
    if (R.path_n === 0) break;
    pick_spot(R, g, R.path_n);
    if (R.best_has) {
      add_spot(R);
      continue;
    }
    for (let i = 0; i < R.path_n; i++) R.skip[R.path[i]] = 1;
    R.stats.trailGapsStuck++;
  }
}
