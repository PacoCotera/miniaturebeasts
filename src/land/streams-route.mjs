// The grid A* of generator 7 (reference gen7/region.mjs:49-68, route): one A* on the flatqueue's order for every grid of the places (a
// stream's route in a cell).
//   land_route_new(cap)                       the record: the cost and parent tables of a grid of at most cap cells, the heap, the path
//   land_route(Rt, W, H, from, to, cost, rec, hw)   the cells from `from` to `to` of a grid of W x H (a cell is y * W + x) into Rt.path,
//        answers their count, or 0 when `to` cannot be reached.
//        cost(c, n, rec) is the cost of moving from the cell c to its 4-neighbour n, or a number below zero when the move is not allowed;
//        rec is the caller's record, passed through.
//        The neighbours are tried up, right, down, left; the heap's pops on equal keys are the package's (heap.mjs).
//        A push the heap refused is counted in Rt.heap.refused.
import { heap_new, heap_clear, heap_push, heap_pop } from './heap.mjs';

const SIDE_DX = [0, 1, 0, -1];
const SIDE_DY = [-1, 0, 1, 0];

export function land_route_new(cap) {
  return {
    g: new Float64Array(cap), prev: new Int32Array(cap), heap: heap_new(16 * cap + 16), path: new Int32Array(cap + 1), n: 0,
    W: 0, H: 0, to: 0, hw: 0, cost: null, rec: null,
  };
}

// The neighbour n of the cell c at (X, Y): relaxed when the move is allowed and shorter.
function relax(Rt, c, X, Y) {
  const n = Y * Rt.W + X;
  const k = Rt.cost(c, n, Rt.rec);
  if (k < 0) return;
  const ng = Rt.g[c] + k;
  if (ng < Rt.g[n]) {
    Rt.g[n] = ng;
    Rt.prev[n] = c;
    heap_push(Rt.heap, n, ng + Rt.hw * Math.max(Math.abs(X - (Rt.to % Rt.W)), Math.abs(Y - ((Rt.to / Rt.W) | 0))));
  }
}

// The four neighbours of the cell c that lie on the grid.
function expand(Rt, c) {
  const x = c % Rt.W;
  const y = (c / Rt.W) | 0;
  for (let d = 0; d < 4; d++) {
    const X = x + SIDE_DX[d];
    const Y = y + SIDE_DY[d];
    if (X >= 0 && Y >= 0 && X < Rt.W && Y < Rt.H) relax(Rt, c, X, Y);
  }
}

// The parents walked back from `to` into Rt.path, then turned round; answers the count.
function path_build(Rt, from) {
  let n = 0;
  Rt.path[n++] = Rt.to;
  for (let c = Rt.to; c !== from;) {
    c = Rt.prev[c];
    Rt.path[n++] = c;
  }
  for (let i = 0, j = n - 1; i < j; i++, j--) {
    const t = Rt.path[i];
    Rt.path[i] = Rt.path[j];
    Rt.path[j] = t;
  }
  Rt.n = n;
  return n;
}

export function land_route(Rt, W, H, from, to, cost, rec, hw) {
  Rt.W = W;
  Rt.H = H;
  Rt.to = to;
  Rt.hw = hw;
  Rt.cost = cost;
  Rt.rec = rec;
  Rt.g.fill(Infinity, 0, W * H);
  Rt.prev.fill(-1, 0, W * H);
  heap_clear(Rt.heap);
  Rt.g[from] = 0;
  heap_push(Rt.heap, from, 0);
  while (Rt.heap.length) {
    const c = heap_pop(Rt.heap);
    if (c === to) break;
    expand(Rt, c);
  }
  if (Rt.prev[to] < 0 && from !== to) return 0;
  return path_build(Rt, from);
}
