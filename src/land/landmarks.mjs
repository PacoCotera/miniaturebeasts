// The landmarks of the realm (reference gen7/landmarks.mjs: landmarksOf, with its list sorted by row then column and its Map by cell): four
// kinds, each region holding its own, placed by landmarks-place.mjs. A region's landmarks are made when first asked and kept (a table of
// fixed slots: one a region of the realm, never changing an answer), so the list of the realm asks every region once.
//   land_landmarks_new()               the record LM, made once: the work of the placing, the regions' table, the trails' distances
//   land_landmark_list_new()           a list record, made once: n, kind, X, Y, ax, ay (the region's slot), name (an index in its
//                                      kind's list: LM_NAME_WORDS), tx, ty (the Hollow Tree's tile, -1 for the other kinds), and at
//                                      (Int16Array a cell of the realm: the entry's index, -1 for none)
//   land_landmark_at(C, LM, D, X, Y)   the landmark of the cell (X, Y), as an entry of the regions' table: LM.kind[e], LM.X[e],
//                                      LM.name[e], LM.tx[e], LM.ty[e]; -1 for none. The cell's own region is made if need be
//   land_cell_taken(C, D, X, Y)        true when no drawn landmark may stand in the cell (no land there, or one of the realm's)
//   land_landmarks(C, LM, D, out)      every region's landmarks into the list out, by row then column; answers their count
// C is the context of the seed, D the seed's decor (decor.mjs), whose Hollow Tree sites and reach the placing reads.
import { RW, RH, NR, ATLAS, MW, MH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { ring_dist_into } from './roads-graph.mjs';
import { num_sort } from './num.mjs';
import { LM_SLOT_CAP } from './landmarks-k.mjs';
import { land_lm_work_new, land_lm_place } from './landmarks-place.mjs';

const REGIONS = ATLAS * ATLAS;
const SLOT_TOTAL = REGIONS * LM_SLOT_CAP;

export function land_landmarks_new() {
  return {
    P: land_lm_work_new(), made: new Float64Array(REGIONS).fill(NaN), n: new Int32Array(REGIONS),
    kind: new Uint8Array(SLOT_TOTAL), X: new Int32Array(SLOT_TOTAL), Y: new Int32Array(SLOT_TOTAL), name: new Int8Array(SLOT_TOTAL),
    tx: new Int32Array(SLOT_TOTAL), ty: new Int32Array(SLOT_TOTAL), d0: new Int16Array(NR), d0_q: new Int32Array(NR), d0_seed: NaN,
    sel: new Int32Array(SLOT_TOTAL), sel_tmp: new Int32Array(SLOT_TOTAL), over: 0,
  };
}

export function land_landmark_list_new() {
  return {
    n: 0, kind: new Uint8Array(SLOT_TOTAL), X: new Int32Array(SLOT_TOTAL), Y: new Int32Array(SLOT_TOTAL), ax: new Uint8Array(SLOT_TOTAL),
    ay: new Uint8Array(SLOT_TOTAL), name: new Int8Array(SLOT_TOTAL), tx: new Int32Array(SLOT_TOTAL), ty: new Int32Array(SLOT_TOTAL),
    at: new Int16Array(NR),
  };
}

// The distance in cells from every cell to the nearest trail, once a seed.
function trail_distance(C, LM) {
  if (LM.d0_seed !== C.seed) {
    ring_dist_into(LM.d0, LM.d0_q, C.W.R.g.on, RW, RH);
    LM.d0_seed = C.seed;
  }
}

function region_of(C, ax, ay) {
  for (let s = 0; s < C.W.regions.length; s++) if (C.W.regions[s].ax === ax && C.W.regions[s].ay === ay) return C.W.regions[s];
  return null;
}

// The table's slot of the region (ax, ay), made if the seed has not made it.
function region_make(C, LM, D, ax, ay) {
  const s = ay * ATLAS + ax;
  if (LM.made[s] === C.seed) return s;
  const P = LM.P;
  const G = region_of(C, ax, ay);
  if (G !== null) {
    trail_distance(C, LM);
    land_lm_place(C, D, P, G, LM.d0);
  } else {
    P.mn = 0;
  }
  LM.n[s] = P.mn;
  LM.over += P.over;
  for (let j = 0; j < P.mn; j++) {
    const i = P.mine[j];
    const e = s * LM_SLOT_CAP + j;
    LM.kind[e] = P.kind[i];
    LM.X[e] = P.X[i];
    LM.Y[e] = P.Y[i];
    LM.name[e] = P.name[i];
    LM.tx[e] = P.tx[i];
    LM.ty[e] = P.ty[i];
  }
  LM.made[s] = C.seed;
  return s;
}

export function land_landmark_at(C, LM, D, X, Y) {
  const s = region_make(C, LM, D, Math.floor(X / MW), Math.floor(Y / MH));
  for (let j = 0; j < LM.n[s]; j++) {
    const e = s * LM_SLOT_CAP + j;
    if (LM.X[e] === X && LM.Y[e] === Y) return e;
  }
  return -1;
}

// Is the cell (X, Y) no place for a drawn landmark: not a land cell (water, an island) or holding a landmark of the realm already?
export function land_cell_taken(realm, decor, cell_x, cell_y) {
  const region = realm.W.regions[Math.floor(cell_y / MH) * ATLAS + Math.floor(cell_x / MW)];
  if (!region) return true;
  const at = (cell_y % MH) * MW + (cell_x % MW);
  if (region.land[at] === L_WATER || region.island[at] !== 0) return true;
  return land_landmark_at(realm, realm.pl.LM, decor, cell_x, cell_y) >= 0;
}

function cmp_row_col(a, b, LM) {
  return LM.Y[a] - LM.Y[b] || LM.X[a] - LM.X[b];
}

function list_copy(LM, out, m) {
  out.at.fill(-1);
  for (let k = 0; k < m; k++) {
    const e = LM.sel[k];
    const s = (e / LM_SLOT_CAP) | 0;
    out.kind[k] = LM.kind[e];
    out.X[k] = LM.X[e];
    out.Y[k] = LM.Y[e];
    out.ax[k] = s % ATLAS;
    out.ay[k] = (s / ATLAS) | 0;
    out.name[k] = LM.name[e];
    out.tx[k] = LM.tx[e];
    out.ty[k] = LM.ty[e];
    out.at[LM.Y[e] * RW + LM.X[e]] = k;
  }
  out.n = m;
  return m;
}

export function land_landmarks(C, LM, D, out) {
  let m = 0;
  for (let ay = 0; ay < ATLAS; ay++) {
    for (let ax = 0; ax < ATLAS; ax++) {
      const s = region_make(C, LM, D, ax, ay);
      for (let j = 0; j < LM.n[s]; j++) LM.sel[m++] = s * LM_SLOT_CAP + j;
    }
  }
  num_sort(LM.sel, m, cmp_row_col, LM, LM.sel_tmp);
  return list_copy(LM, out, m);
}
