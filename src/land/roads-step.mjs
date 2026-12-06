// The cost of a step from one cell to a neighbour (the reference's step() in realmRoads), and the edge probe's cache (its blocked set and
// its probed map) as byte tables.
import { P } from './roads-k.mjs';
import { rim_of, walk_b } from './roads-ctx.mjs';
import { edge_slot } from './roads-graph.mjs';

// What the land of the cell n costs: a bridge, a ford or its kind.
function ground_cost(R, n) {
  if (R.baxis[n]) return P.BRIDGE;
  return R.ford[n] ? P.FORD : P.LAND[R.land[n]];
}

function slope_cost(R, c, n) {
  return Math.min(P.SLOPE_MAX, (Math.abs(R.e[n] - R.e[c]) / P.SLOPE_DIV) | 0);
}

function extra_cost(R, n) {
  let k = R.wander[n];
  if (R.belt[n]) k += P.RANGE_COST;
  if (R.side[n] && !R.ford[n] && !R.baxis[n]) k += P.WATERSIDE;
  return k;
}

// The price of the level change from c to n: STAIR along a south stair of the region, or -1 where a road may not change level.
function level_cost(R, c, n) {
  if (n === c + R.rw && R.level[c] > R.level[n] && R.stair[c]) return P.STAIR;
  if (n === c - R.rw && R.level[n] > R.level[c] && R.stair[n]) return P.STAIR;
  return -1;
}

// Whether the step c to n is shut: off the walkable cells, over a closed edge, or across a bridge's axis (a
// bridge is entered and left straight).
function step_shut(R, c, n) {
  if (!walk_b(R, n) || !walk_b(R, c)) return true;
  if (R.nblocked > 0 && R.blocked[edge_slot(c, n)]) return true;
  const ax = n - c === 1 || c - n === 1 ? 1 : 2;
  return (R.baxis[n] !== 0 && R.baxis[n] !== ax) || (R.baxis[c] !== 0 && R.baxis[c] !== ax);
}

function place_cost(R, c, n) {
  const near_rim = rim_of(R, n) <= 5 ? P.SHORE : 0;
  return P.BASE + ground_cost(R, n) + (R.level[n] ? P.RAISED : 0) + near_rim + slope_cost(R, c, n) + extra_cost(R, n);
}

// The cost of a step from c to its 4-neighbour n, or -1.
export function road_step(R, c, n) {
  if (step_shut(R, c, n)) return -1;
  let k = place_cost(R, c, n);
  if (R.level[n] !== R.level[c]) {
    const s = level_cost(R, c, n);
    if (s < 0) return -1;
    k += s;
  }
  return k;
}

// An edge the probe is not asked about: a ford, a bridge, a change of level, or water at either end.
function free_edge(R, a, b) {
  if (R.ford[a] || R.ford[b] || R.baxis[a] || R.baxis[b]) return true;
  return R.level[a] !== R.level[b] || R.land[a] === 4 || R.land[b] === 4;
}

// The edge probe's answer for the edge a-b (a trail may cross a cell edge only where the places can meet), asked once an edge: 1 yes, 0
// no. Where the edge is a ford, a bridge, a change of level or
// water the answer is yes without a probe. R.nprobed counts the edges asked.
export function cross_ok(R, a, b) {
  if (R.probes.edge_fn === null || free_edge(R, a, b)) return true;
  const slot = edge_slot(a, b);
  if (R.probed[slot] === 0) {
    R.probed[slot] = R.probes.edge_fn(a < b ? a : b, a < b ? b : a, R.probes.edge_rec) ? 1 : 2;
    R.nprobed++;
  }
  return R.probed[slot] === 1;
}

// A branch or a spur is searched without the probe and read after: one that crosses a closed edge is not made.
export function ok_path(R, cells, start, n) {
  for (let i = start + 1; i < start + n; i++) if (!cross_ok(R, cells[i - 1], cells[i])) return false;
  return true;
}
