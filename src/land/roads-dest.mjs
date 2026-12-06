// The trail network's destinations: the features' own, the far shore of each big lake, the bridges' middles; and the marks
// a destination leaves (here, near, covered).
import { P, SIZE, DK_FAR, DK_BRIDGE, FK_BRIDGE, HEART_LANDMARK, HEART_OWN } from './roads-k.mjs';
import { KIND_LAKE } from './features-k.mjs';
import { ring_dist_into } from './roads-graph.mjs';
import { nb_at, cheb } from './features-grid.mjs';
import { num_sort } from './num.mjs';

// Adds a destination; answers its index, or -1 when the list is full.
export function push_dest(R, kind, c, fk, fn, heart) {
  const i = R.nd;
  if (i >= SIZE.DESTS) {
    R.over++;
    return -1;
  }
  R.d_kind[i] = kind;
  R.d_c[i] = c;
  R.d_fk[i] = fk;
  R.d_fn[i] = fn;
  R.d_index[i] = 0;
  R.d_heart[i] = heart;
  R.d_foot[i] = 0;
  R.d_spot[i] = 0;
  R.d_along[i] = 0;
  R.d_branch[i] = 0;
  R.nd++;
  return i;
}

// The features' destinations first, as they are (the reference copies each).
export function copy_dests(R) {
  const F = R.F;
  R.nd = 0;
  for (let i = 0; i < F.ndest; i++) {
    const d = push_dest(R, F.ds_kind[i], F.ds_c[i], F.ls_kind[F.ds_feat[i]], F.ls_n[F.ds_feat[i]], F.ds_heart[i]);
    if (d < 0) continue;
    R.d_index[d] = F.ds_index[i];
    R.d_foot[d] = F.ds_foot[i];
  }
}

// The cell c is a destination's own; the cells within two of it are too near (DEST_GAP 3).
export function mark_dest(R, c) {
  R.is_dest[c] = 1;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = (c % R.rw) + dx;
      const y = ((c / R.rw) | 0) + dy;
      if (x >= 0 && y >= 0 && x < R.rw && y < R.rh) R.near3[y * R.rw + x] = 1;
    }
  }
}

// The cells beside a lake (walkable, not ford, not water of the lake) into R.shore, nshore of them, each once.
function lake_shore(R, b) {
  const w = R.F.w;
  R.nshore = 0;
  set_wet(R, b, 1);
  for (let i = 0; i < w.body_count[b]; i++) {
    for (let k = 0; k < 4; k++) {
      const n = nb_at(R, w.body_cells[w.body_start[b] + i], k);
      if (n < 0 || !R.walk[n] || R.ford[n] || R.wet[n] || R.shore_mark[n]) continue;
      R.shore_mark[n] = 1;
      if (R.nshore < SIZE.SHORE) R.shore[R.nshore++] = n;
      else R.over++;
    }
  }
  set_wet(R, b, 0);
  for (let i = 0; i < R.nshore; i++) R.shore_mark[R.shore[i]] = 0;
  R.hw_shore = Math.max(R.hw_shore, R.nshore);
}

// Marks (1) or clears (0) the water cells of body b in R.wet.
function set_wet(R, b, v) {
  const w = R.F.w;
  for (let i = 0; i < w.body_count[b]; i++) R.wet[w.body_cells[w.body_start[b] + i]] = v;
}

function cmp_near_trail(a, b, R) {
  return (R.d0[a] - R.d0[b]) || (a - b);
}

function cmp_far(a, b, R) {
  return (R.dd[b] - R.dd[a]) || (a - b);
}

// The walk over land from the entry cell, not through the lake's own cells: R.dd the steps (Int16,
// -1 unreached), R.q_cell the cells reached.
function walk_from(R, entry, b) {
  let qn = 1;
  R.dd.fill(-1);
  set_wet(R, b, 1);
  R.q_cell[0] = entry;
  R.dd[entry] = 0;
  for (let h = 0; h < qn; h++) {
    const u = R.q_cell[h];
    for (let k = 0; k < 4; k++) {
      const n = nb_at(R, u, k);
      if (n < 0 || R.dd[n] >= 0 || !R.walk[n] || R.wet[n]) continue;
      R.dd[n] = R.dd[u] + 1;
      R.q_cell[qn++] = n;
    }
  }
  set_wet(R, b, 0);
}

// The shore cell the farthest walk from the shore cell nearest the trail (the lowest cell on a tie), or -1 where the lake has
// no far shore of 4 steps.
function far_shore_of(R, b) {
  lake_shore(R, b);
  if (R.nshore < 4) return -1;
  num_sort(R.shore, R.nshore, cmp_near_trail, R, R.shore_tmp);
  walk_from(R, R.shore[0], b);
  let n = 0;
  for (let i = 0; i < R.nshore; i++) if (R.dd[R.shore[i]] >= 0) R.shore_tmp[n++] = R.shore[i];
  if (n === 0) return -1;
  num_sort(R.shore_tmp, n, cmp_far, R, R.shore_cmp);
  return R.dd[R.shore_tmp[0]] >= 4 ? R.shore_tmp[0] : -1;
}

// The lakes' far shores (kept in R.far_c, R.far_body) from the trail laid so far.
function find_far(R) {
  const w = R.F.w;
  ring_dist_into(R.d0, R.ring_q, R.on_arr, R.rw, R.rh);
  R.nfar = 0;
  for (let b = 0; b < w.nbodies; b++) {
    if (w.body_kind[b] !== KIND_LAKE) continue;
    const c = far_shore_of(R, b);
    if (c < 0) continue;
    if (R.nfar >= SIZE.FAR) {
      R.over++;
      continue;
    }
    R.far_c[R.nfar] = c;
    R.far_body[R.nfar++] = b;
  }
}

function dest_apart(R, c, gap) {
  for (let i = 0; i < R.nd; i++) if (cheb(R, R.d_c[i], c) < gap) return false;
  return true;
}

// The far shores that stand DEST_GAP from every destination so far are destinations (far_dest the index or -1); each
// bridge's middle is one as well.
export function add_far_and_bridges(R) {
  find_far(R);
  for (let i = 0; i < R.nfar; i++) {
    R.far_dest[i] = -1;
    if (dest_apart(R, R.far_c[i], P.DEST_GAP)) R.far_dest[i] = push_dest(R, DK_FAR, R.far_c[i], KIND_LAKE, R.far_body[i], HEART_LANDMARK);
  }
  for (let b = 0; b < R.nbridges; b++) push_dest(R, DK_BRIDGE, R.br_cells[b * 2], FK_BRIDGE, b, HEART_OWN);
}
