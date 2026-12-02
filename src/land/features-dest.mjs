// The realm's destinations (reference gen7/features.mjs realmFeatures, "destinations" and "water comes out along the cliff foot").
// A destination is a kind (DK_*), a cell, the feature it belongs to (a list index), its index along that feature and the heart it
// asks for (HEART_*).
// All are made in the reference's order, sorted stably by (kind, cell), thinned to DEST_GAP apart, then the springs at the cliff
// foot are added and the list sorted again.
import { P, SIZE, WATER, KIND_RIVER, KIND_LAKE, FK_STREAM, FK_GAP, FK_PASS, FK_ESC, AXIS_X, SPRING_ROUNDS } from './features-k.mjs';
import { DK_PASS, DK_RAVINE, DK_FALLS, DK_RAVINE_HEAD, DK_FORD, DK_SPRING, DK_STREAM_MOUTH } from './features-k.mjs';
import { HEART_POST_YARD, HEART_OVERHANG, HEART_BED, HEART_HERD, MOUTH_BODY, DROP_NONE } from './features-k.mjs';
import { cheb, gx, gy, nb_any } from './features-grid.mjs';
import { num_sort } from './num.mjs';
import { feature_at, index_in } from './features-list.mjs';

function raw_dest(F, kind, c, feat, heart) {
  const i = F.nraw;
  if (i >= SIZE.DESTS) {
    F.over++;
    return;
  }
  F.rd_kind[i] = kind;
  F.rd_c[i] = c;
  F.rd_feat[i] = feat;
  F.rd_index[i] = index_in(F, feat, c);
  F.rd_heart[i] = heart;
  F.nraw++;
}

// A ravine reads as one where dry raised land stands on both sides, across `d`, of at least two in three of its cells.
function reads(F, cells, start, count, d) {
  const nr = F.g.nr;
  let n = 0;
  for (let i = 0; i < count; i++) {
    const c = cells[start + i];
    if (c - d < 0 || c + d >= nr || !F.level[c - d] || !F.level[c + d]) continue;
    if (F.land[c - d] !== WATER && F.land[c + d] !== WATER) n++;
  }
  return n * 3 >= 2 * count;
}

function pass_dests(F) {
  for (let p = 0; p < F.npasses; p++) raw_dest(F, DK_PASS, F.ps_c[p], feature_at(F, FK_PASS, p), HEART_POST_YARD);
}

function gap_dests(F, cuts) {
  for (let i = 0; i < cuts.ngap; i++) {
    const d = cuts.gap_axis[i] === AXIS_X ? F.g.rw : 1;
    if (!reads(F, cuts.gap_cells, cuts.gap_start[i], cuts.gap_count[i], d)) F.stats.ravinesNotRead++;
    else raw_dest(F, DK_RAVINE, cuts.gap_mid[i], feature_at(F, FK_GAP, i), HEART_OVERHANG);
  }
}

function falls_dests(F) {
  for (let i = 0; i < F.nfalls; i++) raw_dest(F, DK_FALLS, F.fall_foot[i], feature_at(F, FK_STREAM, F.fall_stream[i]), HEART_OVERHANG);
}

// The step between a ravine's first two cells (or between its cell and its mouth when it has one cell): along x is 1.
function ravine_step(cuts, r) {
  const first = cuts.rav_cells[cuts.rav_start[r]];
  const next = cuts.rav_count[r] > 1 ? cuts.rav_cells[cuts.rav_start[r] + 1] : cuts.rav_mouth[r];
  return Math.abs(next - first);
}

function ravine_dests(F, cuts) {
  for (let i = 0; i < F.nravines; i++) {
    const r = F.rv_cut[i];
    const d = ravine_step(cuts, r) === 1 ? F.g.rw : 1;
    const feat = feature_at(F, FK_STREAM, F.rv_stream[i]);
    if (!reads(F, cuts.rav_cells, cuts.rav_start[r], cuts.rav_count[r], d)) F.stats.ravinesNotRead++;
    else raw_dest(F, DK_RAVINE_HEAD, cuts.rav_head[r], feat, HEART_OVERHANG);
  }
}

function stream_dests(F) {
  const w = F.w;
  for (let s = 0; s < w.nstreams; s++) {
    if (w.st_drop[s] !== DROP_NONE || w.st_seen[s] >= w.st_count[s]) continue;
    const c = w.st_cells[w.st_start[s] + w.st_seen[s]];
    if (nb_any(F.g, c, F.level)) raw_dest(F, DK_SPRING, c, feature_at(F, FK_STREAM, s), HEART_BED);
  }
  for (let s = 0; s < w.nstreams; s++) {
    const m = w.st_mouth_kind[s];
    if (m !== MOUTH_BODY + KIND_RIVER && m !== MOUTH_BODY + KIND_LAKE) continue;
    raw_dest(F, DK_STREAM_MOUTH, w.st_cells[w.st_start[s] + w.st_count[s] - 1], feature_at(F, FK_STREAM, s), HEART_HERD);
  }
}

function ford_dests(F) {
  const w = F.w;
  for (let b = 0; b < w.nbodies; b++) {
    if (w.body_kind[b] !== KIND_RIVER) continue;
    for (let i = 0; i < w.ford_count[b]; i++) raw_dest(F, DK_FORD, w.ford_cells[w.ford_start[b] + i], b, HEART_HERD);
  }
}

function cmp_raw(p, q, F) {
  return F.rd_kind[p] - F.rd_kind[q] || F.rd_c[p] - F.rd_c[q];
}

function cmp_kept(p, q, F) {
  return F.ds_kind[p] - F.ds_kind[q] || F.ds_c[p] - F.ds_c[q];
}

function far_from_kept(F, c) {
  for (let k = 0; k < F.ndest; k++) if (cheb(F.g, F.ds_c[k], c) < P.DEST_GAP) return false;
  return true;
}

function keep_dest(F, i) {
  const k = F.ndest;
  if (k >= SIZE.DESTS) {
    F.over++;
    return;
  }
  F.ds_kind[k] = F.rd_kind[i];
  F.ds_c[k] = F.rd_c[i];
  F.ds_feat[k] = F.rd_feat[i];
  F.ds_index[k] = F.rd_index[i];
  F.ds_heart[k] = F.rd_heart[i];
  F.ds_foot[k] = 0;
  F.ndest++;
}

function thin_dests(F) {
  for (let i = 0; i < F.nraw; i++) F.rd_order[i] = i;
  num_sort(F.rd_order, F.nraw, cmp_raw, F, F.rd_tmp);
  F.ndest = 0;
  for (let i = 0; i < F.nraw; i++) if (far_from_kept(F, F.rd_c[F.rd_order[i]])) keep_dest(F, F.rd_order[i]);
  F.stats.destDropped = F.nraw - F.ndest;
}

// Puts the kept destinations in the order of F.rd_order's sort over the kept arrays (a permutation through scratch).
function sort_kept(F) {
  const n = F.ndest;
  for (let i = 0; i < n; i++) F.rd_order[i] = i;
  num_sort(F.rd_order, n, cmp_kept, F, F.rd_tmp);
  permute(F.ds_kind, F.rd_order, n, F.perm);
  permute(F.ds_c, F.rd_order, n, F.perm);
  permute(F.ds_feat, F.rd_order, n, F.perm);
  permute(F.ds_index, F.rd_order, n, F.perm);
  permute(F.ds_heart, F.rd_order, n, F.perm);
  permute(F.ds_foot, F.rd_order, n, F.perm);
}

function permute(arr, order, n, tmp) {
  for (let i = 0; i < n; i++) tmp[i] = arr[order[i]];
  for (let i = 0; i < n; i++) arr[i] = tmp[i];
}

// ---- springs along the cliff foot ----

function emerge_add(F, c) {
  if (F.nemerge < SIZE.EMERGE) F.emerge[F.nemerge++] = c;
  else F.over++;
}

// Water coming out: a falls' foot, the cell a stream comes out of the raised land, the kept springs and ravine heads.
function find_emerge(F) {
  const w = F.w;
  F.nemerge = 0;
  for (let i = 0; i < F.nfalls; i++) emerge_add(F, F.fall_foot[i]);
  for (let s = 0; s < w.nstreams; s++) {
    const seen = w.st_seen[s];
    if (seen > 0 && seen < w.st_count[s]) emerge_add(F, w.st_cells[w.st_start[s] + seen]);
  }
  for (let k = 0; k < F.ndest; k++) if (F.ds_kind[k] === DK_SPRING || F.ds_kind[k] === DK_RAVINE_HEAD) emerge_add(F, F.ds_c[k]);
}

function spring_floor_ok(F, J, c) {
  if (J.land[c] === WATER || J.coast[c] || J.land[c] === 1 || F.level[c]) return false;
  return (!J.walk || J.walk[c] !== 0) && (!J.comp || J.comp[c] !== 0);
}

function inside_rim(F, c) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  return x > 1 && y > 1 && x < F.g.rw - 2 && y < F.g.rh - 2;
}

function kept_apart(F, c) {
  for (let k = 0; k < F.ndest; k++) if (cheb(F.g, F.ds_c[k], c) < P.DEST_GAP) return false;
  return true;
}

// Whether foot cell c may hold a spring, and is lower than best (by height, then cell).
function spring_better(F, J, c, best) {
  if (c >= F.g.nr || !spring_floor_ok(F, J, c) || !inside_rim(F, c) || !kept_apart(F, c)) return false;
  return best < 0 || J.E[c] < J.E[best] || (J.E[c] === J.E[best] && c < best);
}

// A spring at the lowest of the foot cells feet[lo..hi) that may hold one (a destination keeps DEST_GAP from the others); false
// when none does.
function spring_at(F, J, e, lo, hi) {
  let best = -1;
  for (let i = lo; i < hi; i++) if (spring_better(F, J, F.feet[i], best)) best = F.feet[i];
  if (best < 0) {
    F.stats.springsAtFootRefused++;
    return false;
  }
  const k = F.ndest;
  if (k >= SIZE.DESTS) {
    F.over++;
    return false;
  }
  F.ds_kind[k] = DK_SPRING;
  F.ds_c[k] = best;
  F.ds_feat[k] = feature_at(F, FK_ESC, e);
  F.ds_index[k] = 0;
  F.ds_heart[k] = HEART_BED;
  F.ds_foot[k] = 1;
  F.ndest++;
  emerge_add(F, best);
  F.stats.springsAtFoot++;
  return true;
}

// Whether foot i has no water coming out within SPRING_NEAR of it.
function foot_dry(F, i, n) {
  if (i >= n) return false;
  for (let k = 0; k < F.nemerge; k++) if (cheb(F.g, F.feet[i], F.emerge[k]) <= P.SPRING_NEAR) return false;
  return true;
}

// The first dry stretch of SPRING_RUN feet or more, as F.run0 and F.run1 (inclusive); false when there is none.
function find_run(F, n) {
  for (let i = 0; i < n; i++) {
    if (!foot_dry(F, i, n)) continue;
    let j = i;
    while (j + 1 < n && foot_dry(F, j + 1, n)) j++;
    if (j - i + 1 >= P.SPRING_RUN) {
      F.run0 = i;
      F.run1 = j;
      return true;
    }
    i = j;
  }
  return false;
}

function all_dry(F, n) {
  for (let i = 0; i < n; i++) if (!foot_dry(F, i, n)) return false;
  return true;
}

// One escarpment of SPRING_MIN faces or more: a spring at its lowest foot when no water comes out along it, then springs in dry stretches.
function springs_of(F, J, e) {
  const n = F.es_south[e];
  if (n < P.SPRING_MIN) return;
  for (let i = 0; i < n; i++) F.feet[i] = F.es_faces[F.es_face_start[e] + i] + F.g.rw;
  if (all_dry(F, n) && !spring_at(F, J, e, 0, n)) return;
  for (let round = 0; round < SPRING_ROUNDS; round++) {
    if (!find_run(F, n) || !spring_at(F, J, e, F.run0 + 2, F.run1 - 1)) break;
  }
}

export function land_dests(F, J, cuts) {
  F.nraw = 0;
  F.stats.ravinesNotRead = 0;
  pass_dests(F);
  gap_dests(F, cuts);
  falls_dests(F);
  ravine_dests(F, cuts);
  stream_dests(F);
  ford_dests(F);
  thin_dests(F);
  find_emerge(F);
  F.stats.springsAtFoot = 0;
  F.stats.springsAtFootRefused = 0;
  for (let e = 0; e < F.nesc; e++) springs_of(F, J, e);
  sort_kept(F);
}
