// The gap through the thicket for one part (reference gen7/place.mjs lines 517-559: the middle of cutThicketGaps; docs/land-maker-port.md,
// job 5b): the thinnest crossing, the deer path that bends through the thicket near it, and its carving.
// The scratch added to K (land_path_arrays; the search's queue is K.w.q, the passes' scratch of passes-work.mjs):
//   g_prev  (Int32Array W * H) the way back along the thinnest crossing's search: -2 unseen, -1 a start beside the part
//   g_reach (Int32Array W * H) the rings of thicket within GAP_MAX of a start, -1 for none; g_rq their list, in the order found
//   g_best  (Float64Array W * H) the cheapest cost found to a tile, 0 for none (a step costs at least 1); g_from (Int32Array) the tile
//           before it on that way, -2 for none
//   g_path  (Int32Array W * H) the deer path from its far end back to the part, g_npath tiles
//   g_s, g_s_tmp  the part's tiles in order of position (GAP_SMALL of them at most, and the sort's scratch)
//   g_nseed the starts, g_hit the thicket tile where the crossing ended and g_hit_from the walkable tile of the other part it touches
import { clamp } from './realm-k.mjs';
import { TV_GRASS, TV_THICKET } from './terrain-k.mjs';
import { COAST_REACH } from './ctx-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { simplex_at } from './simplex.mjs';
import { num_sort } from './num.mjs';
import {
  GAP_MAX, GAP_SMALL, GAP_COST_WANDER, GAP_EPS, GAP_NOISE_DX, GAP_NOISE_DY, GAP_WIDE_AT,
} from './gates-k.mjs';
import { parts_target } from './gaps-parts.mjs';
import { land_heap_arrays, heap_clear, heap_push, heap_pop } from './gaps-heap.mjs';

const DX4 = Int8Array.of(1, -1, 0, 0);
const DY4 = Int8Array.of(0, 0, 1, -1);

export function land_path_arrays(K) {
  const n = K.W * K.H;
  K.g_prev = new Int32Array(n);
  K.g_reach = new Int32Array(n);
  K.g_rq = new Int32Array(n);
  K.g_best = new Float64Array(n);
  K.g_from = new Int32Array(n);
  K.g_path = new Int32Array(n);
  K.g_npath = 0;
  K.g_s = new Int32Array(GAP_SMALL);
  K.g_s_tmp = new Int32Array(GAP_SMALL);
  K.g_nseed = 0;
  K.g_hit = -1;
  K.g_hit_from = -1;
  land_heap_arrays(K);
}

// May tile i (a window index; an index outside the window is none) be cut: thicket, not in the coast band.
export function gap_cuttable(K, i) {
  if (i < 0 || i >= K.W * K.H || K.t[i] !== TV_THICKET) return false;
  return land_inland(K.gx0 + (i % K.W), K.gy0 + ((i / K.W) | 0)) >= COAST_REACH;
}

function tile_less(a, b) {
  return a - b;
}

// ---- the thinnest crossing ----

// The cuttable thicket tiles beside the part c, in the order of the part's tiles by position, are the starts. Returns their count.
function crossing_starts(K, c) {
  K.g_prev.fill(-2);
  const n = K.c_n[c];
  for (let i = 0; i < n; i++) K.g_s[i] = K.c_tiles[K.c_start[c] + i];
  num_sort(K.g_s, n, tile_less, null, K.g_s_tmp);
  let q = 0;
  for (let i = 0; i < n; i++) {
    const x = K.g_s[i] % K.W;
    const y = (K.g_s[i] / K.W) | 0;
    for (let d = 0; d < 4; d++) {
      const a = x + DX4[d];
      const b = y + DY4[d];
      if (a < 0 || b < 0 || a >= K.W || b >= K.H) continue;
      const m = b * K.W + a;
      if (gap_cuttable(K, m) && K.g_prev[m] === -2) {
        K.g_prev[m] = -1;
        K.w.q[q++] = m;
      }
    }
  }
  K.g_nseed = q;
  return q;
}

// One tile m of the ring search: ends it where it touches walkable ground of another part the part c is joined to; else its cuttable
// thicket neighbours join the queue. Returns the queue's new length.
function ring_step(K, c, m, n) {
  const x = m % K.W;
  const y = (m / K.W) | 0;
  for (let d = 0; d < 4; d++) {
    const a = x + DX4[d];
    const b = y + DY4[d];
    if (a < 0 || b < 0 || a >= K.W || b >= K.H) continue;
    const k = b * K.W + a;
    if (parts_target(K, k, c)) {
      K.g_hit = m;
      K.g_hit_from = k;
      return n;
    }
    if (gap_cuttable(K, k) && K.g_prev[k] === -2) {
      K.g_prev[k] = m;
      K.w.q[n++] = k;
    }
  }
  return n;
}

// Outward through thicket from the starts, a step a ring, to the first ring that touches another part (at most GAP_MAX rings). g_hit is
// -1 where none does.
function crossing_search(K, c, n) {
  K.g_hit = -1;
  K.g_hit_from = -1;
  let h = 0;
  for (let ring = 1; h < n && K.g_hit < 0 && ring <= GAP_MAX; ring++) {
    const end = n;
    for (; h < end && K.g_hit < 0; h++) n = ring_step(K, c, K.w.q[h], n);
  }
}

// ---- the deer path ----

// Takes the thicket beside tile m, one step further from the starts, into the reach; returns the list's new length.
function reach_grow(K, m, n) {
  for (let d = 0; d < 4; d++) {
    const a = (m % K.W) + DX4[d];
    const b = ((m / K.W) | 0) + DY4[d];
    if (a < 0 || b < 0 || a >= K.W || b >= K.H) continue;
    const k = b * K.W + a;
    if (gap_cuttable(K, k) && K.g_reach[k] < 0) {
      K.g_reach[k] = K.g_reach[m] + 1;
      K.g_rq[n++] = k;
    }
  }
  return n;
}

// The thicket within GAP_MAX steps of the starts, through thicket only: g_reach by steps from a start, g_rq in the order found.
function reach_make(K) {
  K.g_reach.fill(-1);
  let n = 0;
  for (let i = 0; i < K.g_nseed; i++) {
    K.g_reach[K.w.q[i]] = 0;
    K.g_rq[n++] = K.w.q[i];
  }
  for (let h = 0; h < n; h++) {
    if (K.g_reach[K.g_rq[h]] < GAP_MAX) n = reach_grow(K, K.g_rq[h], n);
  }
}

// A step costs 1 plus a noise of the world position (as the trail's wander), so the path bends.
function step_cost(C, K, m) {
  return 1 + GAP_COST_WANDER * clamp(0.5 + 0.5 * simplex_at(C.nS, K.gx0 + (m % K.W), K.gy0 + ((m / K.W) | 0)), 0, 1);
}

// Does tile m touch walkable ground of another part the part c is joined to?
function touches_target(K, c, m) {
  const x = m % K.W;
  const y = (m / K.W) | 0;
  for (let d = 0; d < 4; d++) {
    const a = x + DX4[d];
    const b = y + DY4[d];
    if (a >= 0 && b >= 0 && a < K.W && b < K.H && parts_target(K, b * K.W + a, c)) return true;
  }
  return false;
}

// Takes the neighbours of tile m (at cost d) that the reach holds into the search, where it is cheaper than the way known.
function relax(C, K, m, d) {
  const x = m % K.W;
  const y = (m / K.W) | 0;
  for (let i = 0; i < 4; i++) {
    const a = x + DX4[i];
    const b = y + DY4[i];
    if (a < 0 || b < 0 || a >= K.W || b >= K.H) continue;
    const k = b * K.W + a;
    if (K.g_reach[k] < 0) continue;
    const nd = d + step_cost(C, K, k);
    if (K.g_best[k] === 0 || nd < K.g_best[k] - GAP_EPS) {
      K.g_best[k] = nd;
      K.g_from[k] = m;
      heap_push(K, nd, k);
    }
  }
}

// The cheapest walk through the reach from the starts to a tile that touches the other part: that tile, or -1.
function cheapest_walk(C, K, c) {
  K.g_best.fill(0);
  K.g_from.fill(-2);
  heap_clear(K);
  for (let i = 0; i < K.g_nseed; i++) {
    const s = K.g_rq[i];
    const cost = step_cost(C, K, s);
    K.g_best[s] = cost;
    K.g_from[s] = -1;
    heap_push(K, cost, s);
  }
  while (K.nheap > 0) {
    heap_pop(K);
    const m = K.pop_t;
    if (K.pop_d > K.g_best[m] + GAP_EPS) continue;
    if (touches_target(K, c, m)) return m;
    relax(C, K, m, K.pop_d);
  }
  return -1;
}

// The path from the goal back to a start (by the cheapest walk, else the crossing's own way), into g_path.
function trace_path(K, goal) {
  let n = 0;
  for (let m = goal; m >= 0; m = K.g_from[m] !== -2 ? K.g_from[m] : K.g_prev[m]) K.g_path[n++] = m;
  K.g_npath = n;
}

// ---- the carving ----

function carve(K, k) {
  if (!gap_cuttable(K, k)) return;
  K.t[k] = TV_GRASS;
  K.gate[k] = 1;
  K.gaps[k] = 1;
}

// Does the path run along x at step n? By the tiles before and after it; a path of one tile, by the part it touches (the same row).
function path_horizontal(K, n) {
  const len = K.g_npath;
  const a = K.g_path[Math.max(0, n - 1)];
  const b = K.g_path[Math.min(len - 1, n + 1)];
  if (len <= 1) return ((K.g_hit / K.W) | 0) === ((K.g_hit_from / K.W) | 0);
  return Math.abs((b % K.W) - (a % K.W)) >= Math.abs(((b / K.W) | 0) - ((a / K.W) | 0));
}

// The side of the path (1 or -1) that gets the extra tile at the world tile (wx, wy): the side the noise picks.
function side_of(C, wx, wy) {
  return clamp(0.5 + 0.5 * simplex_at(C.nE, wx, wy), 0, 1) > 0.5 ? 1 : -1;
}

// The step n of the path carved: its tile and the one on the noise's side, a third on the other side where the noise says wide or at a
// mouth, and at a mouth the two tiles beside those on the way along (a flare). (sx, sy) is the step across the path.
function carve_step(C, K, n, horiz) {
  const m = K.g_path[n];
  const x = m % K.W;
  const y = (m / K.W) | 0;
  const sx = horiz ? 0 : 1;
  const sy = horiz ? 1 : 0;
  const side = side_of(C, K.gx0 + x, K.gy0 + y);
  const mouth = n < 2 || n >= K.g_npath - 2;
  carve(K, m);
  carve(K, (y + side * sy) * K.W + x + side * sx);
  if (mouth || simplex_at(C.nD, K.gx0 + x + GAP_NOISE_DX, K.gy0 + y + GAP_NOISE_DY) > GAP_WIDE_AT) {
    carve(K, (y - side * sy) * K.W + x - side * sx);
  }
  if (!mouth) return;
  carve(K, (y + sy) * K.W + x + sx + side * (horiz ? 1 : 0));
  carve(K, (y - sy) * K.W + x - sx - side * (horiz ? 1 : 0));
}

// Carves the path 2 to 3 tiles wide by the noise, its two edges ragged, flared at both ends into a mouth.
function carve_path(C, K) {
  for (let n = 0; n < K.g_npath; n++) carve_step(C, K, n, path_horizontal(K, n));
}

// The gap for the pocket c: the thinnest crossing, then the deer path along it carved. Returns 1 where a gap was cut, 0 where no other
// part is within reach.
export function land_cut_gap(C, K, c) {
  const nseed = crossing_starts(K, c);
  crossing_search(K, c, nseed);
  if (K.g_hit < 0) return 0;
  reach_make(K);
  let goal = cheapest_walk(C, K, c);
  if (goal < 0) goal = K.g_hit;
  trace_path(K, goal);
  if (K.g_npath > GAP_MAX + 6) {   // a wander never runs far past the thinnest crossing
    K.g_from.fill(-2);
    trace_path(K, K.g_hit);
  }
  carve_path(C, K);
  return 1;
}
