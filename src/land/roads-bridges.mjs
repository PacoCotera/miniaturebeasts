// The trail network's bridges: a straight span of 1 to BR_SPAN cells of deep water (a river or a lake's narrows), both ends dry walkable
// on one level, where the way round on foot is BR_RATIO times the
// bridge's own road or more; at most BR_MAX_REALM, one a region, BR_GAP cells apart, and only where the bank probe passes.
import { P, SIZE, BR_LIMIT, BR_NO_WAY, HASH_BRIDGE } from './roads-k.mjs';
import { deep_water, rim_of, slot_of, road_h32 } from './roads-ctx.mjs';
import { nb_at, cheb } from './features-grid.mjs';
import { num_sort } from './num.mjs';

function dry(R, c) {
  return c >= 0 && c < R.nr && R.walk[c] && !R.ford[c] && !deep_water(R, c) && R.comp[c] && rim_of(R, c) >= P.SHORE_IN;
}

// The water cells from c in steps of d (at most BR_SPAN, none on the coast) into R.span, their count in
// R.span_n; answers the cell after them.
function water_run(R, c, d, ax) {
  let n = 0;
  let k = c + d;
  while (n < P.BR_SPAN && k < R.nr && !(ax === 1 && k % R.rw === 0) && deep_water(R, k) && !R.coast[k]) {
    R.span[n++] = k;
    k += d;
  }
  R.span_n = n;
  return k;
}

// A run that is no bridge: no water, off the grid, a dry far bank that is not (or not on the one low level of the near bank).
function bad_span(R, c, k, ax) {
  if (R.span_n === 0 || k >= R.nr || (ax === 1 && k % R.rw === 0)) return true;
  return !dry(R, k) || R.level[c] !== R.level[k] || R.level[c] !== 0;
}

function add_cand(R, c, k, ax) {
  const i = R.nbc;
  if (i >= SIZE.BR_CANDS) {
    R.over++;
    return;
  }
  R.bc_a[i] = c;
  R.bc_b[i] = k;
  R.bc_n[i] = R.span_n;
  R.bc_c0[i] = R.span[0];
  R.bc_c1[i] = R.span[1];
  R.bc_ax[i] = ax;
  R.nbc++;
}

function cand_dir(R, c, d, ax) {
  if (ax === 1 && c % R.rw === R.rw - 1) return;
  const k = water_run(R, c, d, ax);
  if (!bad_span(R, c, k, ax)) add_cand(R, c, k, ax);
}

// The way round on foot from a to b (one level, fords, no bridge, no deep water), in steps within lim, or -1.
function detour(R, a, b, lim) {
  const q = R.bq;
  let qn = 1;
  let res = -1;
  q[0] = a;
  R.bdist[a] = 0;
  for (let h = 0; h < qn; h++) {
    const u = q[h];
    const k = R.bdist[u];
    if (u === b) {
      res = k;
      break;
    }
    if (k >= lim) continue;
    qn = detour_expand(R, u, k, qn);
  }
  for (let i = 0; i < qn; i++) R.bdist[q[i]] = -1;
  return res;
}

function detour_expand(R, u, k, qn) {
  let n4 = qn;
  for (let s = 0; s < 4; s++) {
    const n = nb_at(R, u, s);
    if (n < 0 || R.bdist[n] >= 0 || !R.walk[n] || R.level[n] !== R.level[u] || deep_water(R, n)) continue;
    R.bdist[n] = k + 1;
    R.bq[n4++] = n;
  }
  return n4;
}

// The candidates whose way round is long enough, in R.bc_order (nok of them).
function ok_cands(R) {
  R.nok = 0;
  for (let i = 0; i < R.nbc; i++) {
    const r = detour(R, R.bc_a[i], R.bc_b[i], BR_LIMIT);
    const around = r < 0 ? BR_NO_WAY : r;
    if (around < P.BR_RATIO * (R.bc_n[i] + 2)) continue;
    R.bc_around[i] = around;
    R.bc_hash[i] = road_h32(R.seed, R.bc_a[i], HASH_BRIDGE);
    R.bc_order[R.nok++] = i;
  }
}

// The reference's order: the shorter span first, then the longer way round, then the hash, then the cell (ties as the candidates came).
function cmp_bridge(i, j, R) {
  return (R.bc_n[i] - R.bc_n[j]) || (R.bc_around[j] - R.bc_around[i]) || (R.bc_hash[i] - R.bc_hash[j]) || (R.bc_a[i] - R.bc_a[j]);
}

function gap_ok(R, k) {
  for (let b = 0; b < R.nbridges; b++) if (cheb(R, R.br_cells[b * 2], R.bc_c0[k]) < P.BR_GAP) return false;
  return true;
}

// Whether candidate k is taken: its region has no bridge yet, none is within BR_GAP, and the bank probe passes (a bridge
// it refuses is counted in stats.bridgesMoved).
function bridge_takes(R, k) {
  if (R.slot_used[slot_of(R, R.bc_a[k])] || !gap_ok(R, k)) return false;
  if (R.probes.bank_fn !== null && !R.probes.bank_fn(R.bc_a[k], R.bc_b[k], R.probes.bank_rec)) {
    R.stats.bridgesMoved++;
    return false;
  }
  return true;
}

function add_bridge(R, k) {
  const b = R.nbridges++;
  R.slot_used[slot_of(R, R.bc_a[k])] = 1;
  R.br_a[b] = R.bc_a[k];
  R.br_b[b] = R.bc_b[k];
  R.br_n[b] = R.bc_n[k];
  R.br_cells[b * 2] = R.bc_c0[k];
  R.br_cells[b * 2 + 1] = R.bc_c1[k];
  R.br_axis[b] = R.bc_ax[k];
  R.br_around[b] = R.bc_around[k];
}

// The bridges of the realm: R.nbridges of them, and R.baxis on each bridge's water cells (1 east-west, 2 north-south).
export function make_bridges(R) {
  R.nbc = 0;
  R.nbridges = 0;
  for (let c = 0; c < R.nr; c++) {
    if (!dry(R, c)) continue;
    cand_dir(R, c, 1, 1);
    cand_dir(R, c, R.rw, 2);
  }
  ok_cands(R);
  num_sort(R.bc_order, R.nok, cmp_bridge, R, R.bc_tmp);
  for (let t = 0; t < R.nok; t++) {
    if (R.nbridges >= P.BR_MAX_REALM) break;
    if (bridge_takes(R, R.bc_order[t])) add_bridge(R, R.bc_order[t]);
  }
  for (let b = 0; b < R.nbridges; b++) {
    for (let i = 0; i < R.br_n[b]; i++) R.baxis[R.br_cells[b * 2 + i]] = R.br_axis[b];
  }
  R.stats.bridges = R.nbridges;
}
