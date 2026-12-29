// The cell's landmark tile and its creatures' spawn areas (reference gen7/hold.mjs:155-177: the landmark, life).
//   place_landmark(S, F)   the cell's landmark (S.lm_e, its entry of the landmarks' table, -1 for none) on a tile of the main ground:
//                          into F.nlm, lm_kind, lm_name, lm_x, lm_y, and S.lm_tx,
//                          S.lm_ty (-1 for none) for the finds and strikes to keep clear
//   place_spawns(S, F)     the spawn area of each kind that lives on the cell's land: into F.nspawn with sp_*, and the herds of S (the
//                          kinds with a herd of three or more in the cell: S.nherd, hd_sp, hd_x, hd_y)
// A tile "near the middle" is the one with the least distance to the place's middle, (12.5, 14.5), the first in reading order on a tie;
// the distance is counted in whole numbers (four times the square).
import { CW, CH } from './levels-k.mjs';
import { L_POND, L_WOOD } from './realm-level-k.mjs';
import { LM_HOLLOW, LM_WINDSTEP, LM_SPLIT, LM_STONE, LM_ROOT } from './landmarks-k.mjs';
import { lmk_sites_in } from './decor-landmark.mjs';
import { K_STONE } from './decor-k.mjs';
import { NC } from './edge.mjs';
import { TV_SAND, TV_SCREE } from './terrain-k.mjs';
import { LIFE_HERD_SIZE } from './life-k.mjs';
import { LIFE_LIST_MAX } from './life.mjs';
import { PLACE_AREA_MAX } from '../data/place-file.mjs';
import { WET_TERRAIN } from './hold-k.mjs';
import { cell_tt, cell_near, cell_near_terrain } from './hold-cell.mjs';
import { ground_free } from './hold-ground.mjs';
import { hold_roulette, hold_u_si } from './hold-hash.mjs';

const NEAR_ANY = 0;
const NEAR_WET = 1;
const NEAR_SAND = 2;
const KPB = LIFE_LIST_MAX;
const WIDE_AREA = 6;
const WIDE_ROWS = 4;
const NARROW_AREA = 4;
const NARROW_ROWS = 3;
const SPAWN_REACH = 2;
const SHADE_REACH = 3;
const SHADE_TREES = 2;
const WET_WEIGHT = 2;
const SHADE_WEIGHT = 2;

function middle_dist(x, y) {
  return (2 * x - 25) * (2 * x - 25) + (2 * y - 29) * (2 * y - 29);
}

function near_ok(S, mode, x, y) {
  if (mode === NEAR_WET) return cell_near_terrain(S, x, y, 1, WET_TERRAIN) === 1;
  if (mode === NEAR_SAND) return cell_tt(S, x, y) === TV_SAND || cell_tt(S, x, y) === TV_SCREE;
  return true;
}

// The index of the free tile near the middle that the mode accepts (in the list of S.ground), or -1.
function near_tile(S, mode) {
  const g = S.ground;
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < g.tn; i++) {
    if (!near_ok(S, mode, g.tx[i], g.ty[i])) continue;
    const d = middle_dist(g.tx[i], g.ty[i]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

// The way up nearest the middle (the first on a tie), or -1.
function nearest_wayup(S) {
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < S.way.n; i++) {
    const d = middle_dist(S.way.x[i], S.way.y[i]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

function lm_set(S, x, y) {
  S.lm_tx = x;
  S.lm_ty = y;
}

function lm_near(S, mode) {
  const i = near_tile(S, mode);
  if (i >= 0) {
    lm_set(S, S.ground.tx[i], S.ground.ty[i]);
    return true;
  }
  return false;
}

// The tile of a windstep: two tiles above the middle of the way up
// nearest the middle, when that tile is free, else a tile near the middle.
function windstep_tile(S) {
  const i = nearest_wayup(S);
  if (i >= 0) {
    const x = S.way.x[i] + (S.way.w[i] >> 1);
    const y = S.way.y[i] - 2;
    if (ground_free(S, x, y) === 1) {
      lm_set(S, x, y);
      return;
    }
  }
  lm_near(S, NEAR_ANY);
}

// The landmark's tile by its kind: the Hollow Tree's own, a windstep above its way up, the Split Stone where the plan put it (else on
// sand or scree), the others by water; each failing to a tile near the middle.
function landmark_tile(S) {
  const LM = S.LM;
  const e = S.lm_e;
  const kind = LM.kind[e];
  lm_set(S, -1, -1);
  if (kind === LM_HOLLOW && LM.tx[e] >= 0) lm_set(S, LM.tx[e] - S.x0, LM.ty[e] - S.y0);
  else if (kind === LM_WINDSTEP) windstep_tile(S);
  else if (kind === LM_SPLIT && S.CT.lm_x >= 0) lm_set(S, S.CT.lm_x, S.CT.lm_y);
  else if (!lm_near(S, kind === LM_SPLIT ? NEAR_SAND : NEAR_WET)) lm_near(S, NEAR_ANY);
}

// The drawn landmark whose site (decor-landmark.mjs) lies in the cell: its kind (LM_STONE, LM_ROOT), its tile into S.lm_tx, S.lm_ty (the
// cell's own tiles); -1 for none. A site lies a picture's height from every edge of its place, so the cell holds the whole of it.
function site_kind(S) {
  const sites = S.D.lmkSites;
  lmk_sites_in(S.D, S.x0, S.y0, S.x0 + CW - 1, S.y0 + CH - 1);
  for (let at = 0; at < sites.count; at++) {
    const col = sites.x[at] - S.x0, row = sites.y[at] - S.y0;
    if (col < 0 || row < 0 || col >= CW || row >= CH) continue;
    lm_set(S, col, row);
    return sites.kind[at] === K_STONE ? LM_STONE : LM_ROOT;
  }
  return -1;
}

// The map file keeps a landmark's tile inside the place's own 24 x 28 (store/mapfile.mjs refuses a land with one outside it): a tile the
// kind's own rule puts on the window's last column or row (the Hollow Tree's site, a windstep's way up) moves one tile in. A cell holds one
// landmark: the realm's own, else the drawn one of its site (named for its kind, the one name of its list).
export function place_landmark(S, F) {
  lm_set(S, -1, -1);
  let kind = -1, name = 0;
  if (S.lm_e >= 0) {
    landmark_tile(S);
    kind = S.LM.kind[S.lm_e];
    name = S.LM.name[S.lm_e];
  } else {
    kind = site_kind(S);
  }
  if (kind < 0 || S.lm_tx < 0) return;
  lm_set(S, Math.min(S.lm_tx, CW - 1), Math.min(S.lm_ty, CH - 1));
  F.nlm = 1;
  F.lm_kind = kind;
  F.lm_name = name;
  F.lm_x = S.lm_tx;
  F.lm_y = S.lm_ty;
}

// The weight of each free tile for the kind's area: one, two more by water for a
// kind that lives on ponds, two more under trees for a kind that lives in woods.
function spawn_weights(S, wet, shady) {
  const g = S.ground;
  for (let i = 0; i < g.tn; i++) {
    let w = 1;
    if (wet === 1 && cell_near_terrain(S, g.tx[i], g.ty[i], SPAWN_REACH, WET_TERRAIN) === 1) w += WET_WEIGHT;
    if (shady === 1 && cell_near(S.trees, g.tx[i], g.ty[i], SHADE_REACH) >= SHADE_TREES) w += SHADE_WEIGHT;
    S.wt[i] = w;
  }
}

// The spawn area of the kind j of the region on the free tile t of the place: its size by its herd, into F.
function spawn_add(S, F, j, t) {
  const g = S.ground;
  const big = S.LF.count[(S.r * NC + S.c) * KPB + j] >= LIFE_HERD_SIZE;
  const rw = big ? WIDE_AREA : NARROW_AREA;
  const rh = big ? WIDE_ROWS : NARROW_ROWS;
  const n = F.nspawn++;
  F.sp_x[n] = Math.max(1, Math.min(CW - rw + 1, g.tx[t] - (rw >> 1)));
  F.sp_y[n] = Math.max(1, Math.min(CH - rh + 1, g.ty[t] - (rh >> 1)));
  F.sp_w[n] = rw;
  F.sp_h[n] = rh;
  F.sp_kind[n] = S.LF.ksp[S.r * KPB + j];
  F.sp_count[n] = S.LF.count[(S.r * NC + S.c) * KPB + j];
  if (big) {
    S.hd_sp[S.nherd] = F.sp_kind[n];
    S.hd_x[S.nherd] = g.tx[t];
    S.hd_y[S.nherd] = g.ty[t];
    S.nherd++;
  }
}

// Does the kind j of the region live on the cell's land?
function kind_lives(S, j) {
  return ((S.LF.khab[S.r * KPB + j] >> S.land) & 1) === 1;
}

export function place_spawns(S, F) {
  const LF = S.LF;
  const g = S.ground;
  S.nherd = 0;
  let mine = 0;
  for (let j = 0; j < LF.kn[S.r]; j++) mine += kind_lives(S, j) ? 1 : 0;
  for (let j = 0; j < LF.kn[S.r]; j++) {
    if (mine > 0 && !kind_lives(S, j)) continue;
    if (F.nspawn >= PLACE_AREA_MAX) break;   // a place stores four areas: the first four kinds of the list keep theirs
    const hab = LF.khab[S.r * KPB + j];
    spawn_weights(S, (hab >> L_POND) & 1, (hab >> L_WOOD) & 1);
    const t = hold_roulette(S.wt, g.tn, hold_u_si(S.h0, 'spawn', LF.ksp[S.r * KPB + j]));
    if (t >= 0) spawn_add(S, F, j, t);
  }
}
