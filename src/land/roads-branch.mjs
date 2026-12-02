// Branches: a short walk from a cell to the nearest cell of a trail (the reference's branchTo), and the join of a destination to the
// trail by one.
import { P, LK_DEST, LAND_POND } from './roads-k.mjs';
import { DK_PASS, DK_RAVINE } from './features-k.mjs';
import { DK_BRIDGE } from './roads-k.mjs';
import { ok_path } from './roads-step.mjs';
import { list_add } from './roads-lists.mjs';
import { nb_at } from './features-grid.mjs';

function branch_expand(R, u, k, qn) {
  let n4 = qn;
  for (let s = 0; s < 4; s++) {
    const n = nb_at(R, u, s);
    if (n < 0 || R.pv[n] !== -2 || !R.walk[n] || R.land[n] === LAND_POND || R.level[n] !== R.level[u]) continue;
    R.pv[n] = u;
    R.q_cell[n4] = n;
    R.q_k[n4++] = k + 1;
  }
  return n4;
}

function trace_back(R, u) {
  let n = 0;
  for (let v = u; v >= 0; v = R.pv[v]) R.bt_cells[n++] = v;
  return n;
}

// From cell s, the first cell of the byte array onr within `reach` steps (a walk over walkable cells that are not pond, on one level):
// the cells from it back to s into R.bt_cells, answers their
// count, or 0 when there is none.
export function branch_to(R, s, onr, reach) {
  let qn = 1;
  let found = 0;
  R.q_cell[0] = s;
  R.q_k[0] = 0;
  R.pv[s] = -1;
  for (let h = 0; h < qn; h++) {
    const u = R.q_cell[h];
    if (onr[u]) {
      found = trace_back(R, u);
      break;
    }
    if (R.q_k[h] < reach) qn = branch_expand(R, u, R.q_k[h], qn);
  }
  for (let i = 0; i < qn; i++) R.pv[R.q_cell[i]] = -2;
  R.bt_n = found;
  R.hw_path = Math.max(R.hw_path, found);
  return found;
}

// A destination off the trail within DEST_REACH places gets a branch to it (a pass, a through-ravine and a bridge are on it already).
export function join_dest(R, d) {
  const kind = R.d_kind[d];
  if (kind === DK_PASS || kind === DK_RAVINE || kind === DK_BRIDGE) return;
  const c = R.d_c[d];
  if (R.on_arr[c] || !R.walk[c]) return;
  const n = branch_to(R, c, R.on_arr, P.DEST_REACH);
  if (n <= 1 || !ok_path(R, R.bt_cells, 0, n)) return;
  list_add(R, R.bt_cells, n, true, LK_DEST);
  for (let i = 0; i < n; i++) R.on_arr[R.bt_cells[i]] = 1;
  R.stats.destBranches++;
  R.d_branch[d] = 1;
}
