// The fork rule: walking any stretch of trail with no fork, a spur leaves it at the last cell within RUN_MAX - 1 steps where one fits (at
// most SPUR places long), over at most SPUR_PASSES passes.
// A stretch where no spur fits is a stuck run, with the reason the land beside it gives.
import { P, SIZE, SPUR_PASSES, LK_SPUR, LAND_POND, WHY_WATER, WHY_NARROW, WHY_CLIFF } from './roads-k.mjs';
import { graph_build, graph_other, edge_slot } from './roads-graph.mjs';
import { ok_path } from './roads-step.mjs';
import { list_add } from './roads-lists.mjs';
import { nb_at } from './features-grid.mjs';

// The runs of the graph: from each cell that is not a plain bend, along each edge not walked yet to the next such cell.
// R.run_cells[run_start[i] .. + run_count[i]).
function run_push(R, c) {
  if (R.nrcells < SIZE.LIST_CELLS) R.run_cells[R.nrcells++] = c;
  else R.over++;
}

function walk_run(R, g, v, w) {
  let a = v;
  let b = w;
  run_push(R, v);
  run_push(R, w);
  R.seen_e[edge_slot(a, b)] = 1;
  while (g.deg[b] === 2) {
    const nx = graph_other(g, b, a);
    if (R.seen_e[edge_slot(b, nx)]) break;
    R.seen_e[edge_slot(b, nx)] = 1;
    a = b;
    b = nx;
    run_push(R, b);
  }
}

function make_runs(R, g) {
  R.nruns = 0;
  R.nrcells = 0;
  R.seen_e.fill(0);
  for (let i = 0; i < g.nkeys; i++) {
    const v = g.keys[i];
    if (g.deg[v] === 2) continue;
    for (let k = 0; k < g.deg[v]; k++) {
      const w = g.nbr[v * 4 + k];
      if (R.seen_e[edge_slot(v, w)]) continue;
      const start = R.nrcells;
      walk_run(R, g, v, w);
      if (R.nruns >= SIZE.RUNS) {
        R.over++;
        continue;
      }
      R.run_start[R.nruns] = start;
      R.run_count[R.nruns++] = R.nrcells - start;
    }
  }
}

// Whether the step v to n is a legal level for a spur: the same level, or (loose) a stair of the region.
function step_ok(R, v, n, loose) {
  if (R.level[n] === R.level[v]) return true;
  if (!loose) return false;
  return (n === v + R.rw && R.level[v] > R.level[n] && R.stair[v]) || (n === v - R.rw && R.level[n] > R.level[v] && R.stair[n]);
}

function touches_trail(R, n, v, onr) {
  for (let k = 0; k < 4; k++) {
    const m = nb_at(R, n, k);
    if (m >= 0 && m !== v && onr[m]) return true;
  }
  return false;
}

// Whether a spur may reach the cell n from v: free ground, and (not loose) off fords, water's side and cells touching the trail.
function spur_can(R, v, n, loose, onr) {
  if (R.pv[n] !== -2 || !R.walk[n] || R.land[n] === LAND_POND || onr[n] || !step_ok(R, v, n, loose)) return false;
  if (loose) return true;
  return !R.ford[n] && !R.side[n] && !touches_trail(R, n, v, onr);
}

// The breadth-first walk of at most SPUR steps from u; answers the number of cells reached (R.q_cell, R.q_k, R.pv).
function spur_walk(R, u, loose, onr) {
  let qn = 1;
  R.q_cell[0] = u;
  R.q_k[0] = 0;
  R.pv[u] = -1;
  for (let h = 0; h < qn; h++) {
    const v = R.q_cell[h];
    if (R.q_k[h] >= P.SPUR) continue;
    for (let s = 0; s < 4; s++) {
      const n = nb_at(R, v, s);
      if (n < 0 || !spur_can(R, v, n, loose, onr)) continue;
      R.pv[n] = v;
      R.q_cell[qn] = n;
      R.q_k[qn++] = R.q_k[h] + 1;
    }
  }
  return qn;
}

const MIN_LEN = [2, 1, 1];
const LOOSE = [0, 0, 1];

// A spur from u: the last cell the walk reached, if it is minLen steps away and the edge probe lets the path through. The cells go to
// R.bt_cells from the end back to u; answers their count or 0.
function spur_at(R, u, onr) {
  for (let v = 0; v < 3; v++) {
    const qn = spur_walk(R, u, LOOSE[v], onr);
    const end = R.q_cell[qn - 1];
    let n = 0;
    if (R.q_k[qn - 1] >= MIN_LEN[v]) {
      for (let c = end; c >= 0; c = R.pv[c]) R.bt_cells[n++] = c;
      if (!ok_path(R, R.bt_cells, 0, n)) n = 0;
    }
    for (let i = 0; i < qn; i++) R.pv[R.q_cell[i]] = -2;
    if (n > 0) return n;
  }
  return 0;
}

// Why no spur fits along a stretch: the land beside its cells.
function stuck_why(R, run, count, start) {
  let water = 0;
  let cliff = 0;
  for (let i = start; i < Math.min(count, start + P.RUN_MAX + 1); i++) {
    const c = R.run_cells[run + i];
    for (let k = 0; k < 4; k++) {
      const n = nb_at(R, c, k);
      if (n < 0) continue;
      if (!R.walk[n] && R.land[n] === 4) water++;
      else if (R.level[n] !== R.level[c]) cliff++;
    }
  }
  if (water < cliff) return WHY_CLIFF;
  return water > 0 ? WHY_WATER : WHY_NARROW;
}

function push_stuck(R, base, count, start) {
  const i = R.nstuck;
  if (i >= SIZE.STUCK) {
    R.over++;
    return;
  }
  R.sk_from[i] = R.run_cells[base + start];
  R.sk_to[i] = R.run_cells[base + Math.min(count - 1, start + P.RUN_MAX)];
  R.sk_len[i] = count - start;
  R.sk_why[i] = stuck_why(R, base, count, start);
  R.nstuck++;
}

function add_spur(R, g, n) {
  list_add(R, R.bt_cells, n, true, LK_SPUR);
  for (let i = 0; i < n; i++) g.on[R.bt_cells[i]] = 1;
  if (!R.be_mark[R.bt_cells[0]]) {
    R.be_mark[R.bt_cells[0]] = 1;
    if (R.nbe < SIZE.RUNS) R.be_cells[R.nbe++] = R.bt_cells[0];
    else R.over++;
  }
}

// The spur site of a run from `start`: the last cell within RUN_MAX - 1 steps with a spur (its index, the spur in R.bt_cells), or -1.
function spur_site(R, g, base, count, start) {
  for (let i = Math.min(count - 2, start + P.RUN_MAX - 1); i > start; i--) {
    const n = spur_at(R, R.run_cells[base + i], g.on);
    if (n > 0) {
      R.bt_n = n;
      return i;
    }
  }
  return -1;
}

// The spurs along one run; answers how many it added.
function run_spurs(R, g, r) {
  const base = R.run_start[r];
  const count = R.run_count[r];
  let start = 0;
  let added = 0;
  while (count - start > P.RUN_MAX) {
    const at = spur_site(R, g, base, count, start);
    if (at < 0) {
      push_stuck(R, base, count, start);
      break;
    }
    add_spur(R, g, R.bt_n);
    added++;
    start = at;
  }
  return added;
}

export function make_spurs(R) {
  const g = R.g;
  let spurs = 0;
  for (let pass = 0; pass < SPUR_PASSES; pass++) {
    graph_build(g, R.rw, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
    make_runs(R, g);
    R.nstuck = 0;
    let added = 0;
    R.hw_runs = Math.max(R.hw_runs, R.nruns);
    for (let r = 0; r < R.nruns; r++) if (R.run_count[r] > P.RUN_MAX) added += run_spurs(R, g, r);
    spurs += added;
    R.hw_stuck = Math.max(R.hw_stuck, R.nstuck);
    if (added === 0) break;
  }
  R.stats.spurs = spurs;
}
