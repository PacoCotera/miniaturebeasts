// The place's structure (reference gen7/places.mjs:96-150): the nodes (the ways in and the ends of each way up that walk), one
// shortest-path
// flood a node on the heap, the minimum spanning forest over the nodes by path length drawn as shortest paths (the spine), and the
// walking distance from the ways in and from the spine.
//   land_spine(P, W)   lays P.spine, P.dent and P.dsp from the plan's entries and ways (P) and the work W (land_frame, frame_tables and
//                      step_bits done); leaves the spine's tiles listed in W.srcs[0 .. W.nspine)
// A distance is a Float32 table as the reference has it; a step costs 0.5 on a trail tile and 1 else (the paths), 1 or 1.41 (the floods),
// doubles added and rounded into the table.
import { heap_push, heap_pop, heap_peek_value, heap_clear } from './heap.mjs';
import { num_sort } from './num.mjs';
import { TV_PATH } from './terrain-k.mjs';
import { PW, PH, PN, STEP4_DX, STEP4_DY, STEP8_DX, STEP8_DY, STEP8_COST, FLOOD_POPS, NODE_CAP } from './plan-k.mjs';

const TRAIL_COST = 0.5;

function push_checked(W, id, d) {
  if (heap_push(W.heap, id, d) === 0) W.over++;
}

// ---- the nodes ----

function node_add(W, k) {
  if (k >= 0 && k < PN && W.walk[k] === 1) {
    if (W.nnode === NODE_CAP) W.over++;
    else W.node[W.nnode++] = k;
  }
}

// The entries, then the foot and the head of each way up, in the frame's own indexes: a node that does not walk is left out.
function nodes_make(P, W) {
  W.nnode = 0;
  for (let i = 0; i < P.entries.n; i++) node_add(W, P.entries.y[i] * PW + P.entries.x[i]);
  for (const a of W.A.wus) {
    node_add(W, (a.y + 1) * PW + a.x);
    node_add(W, a.y * PW + a.x);
  }
}

// ---- one flood a node, four ways of stepping, with the parent of every tile ----

function flood4(W, i) {
  const par = i * PN;
  W.par.fill(-1, par, par + PN);
  W.dm.fill(Infinity);
  heap_clear(W.heap);
  const s = W.node[i];
  W.dm[s] = 0;
  push_checked(W, s, 0);
  while (W.heap.length > 0) {
    const d = heap_peek_value(W.heap);
    const cc = heap_pop(W.heap);
    if (d > W.dm[cc]) continue;
    for (let k = 0; k < 4; k++) {
      if ((W.sb[cc] & (1 << k)) === 0) continue;
      const n = cc + STEP4_DY[k] * PW + STEP4_DX[k];
      const nd = d + (W.terrain[n] === TV_PATH ? TRAIL_COST : 1);
      if (nd < W.dm[n]) {
        W.dm[n] = nd;
        W.par[par + n] = cc;
        push_checked(W, n, nd);
      }
    }
  }
}

// The reached pairs (i, j), i < j, with the distance.
function pairs_of(W, i) {
  for (let j = i + 1; j < W.nnode; j++) {
    const d = W.dm[W.node[j]];
    if (d === Infinity) continue;
    W.pair_a[W.npair] = i;
    W.pair_b[W.npair] = j;
    W.pair_d[W.npair] = d;
    W.pair_ord[W.npair] = W.npair;
    W.npair++;
  }
}

// ---- the forest ----

// The order of two whole numbers' decimal words (the reference sorts the pairs by their keys `i,j` as strings): the shorter word
// first when it begins the longer.
function word_cmp(a, b) {
  let pa = a;
  let pb = b;
  let la = 1;
  let lb = 1;
  for (let v = a; v >= 10; v = Math.floor(v / 10)) la++;
  for (let v = b; v >= 10; v = Math.floor(v / 10)) lb++;
  for (let k = la; k < lb; k++) pa *= 10;
  for (let k = lb; k < la; k++) pb *= 10;
  if (pa !== pb) return pa - pb;
  return la - lb;
}

// By the pair's length, then by its key as a string.
function cmp_pair(a, b, W) {
  const da = W.pair_d[a];
  const db = W.pair_d[b];
  if (da !== db) return da - db;
  return word_cmp(W.pair_a[a], W.pair_a[b]) || word_cmp(W.pair_b[a], W.pair_b[b]);
}

function find(W, i) {
  let k = i;
  while (W.uf[k] !== k) {
    W.uf[k] = W.uf[W.uf[k]];
    k = W.uf[k];
  }
  return k;
}

// The spine takes the path of a pair, from the node j back to the node i along the parents of i's flood.
function path_mark(P, W, p) {
  const par = W.pair_a[p] * PN;
  for (let n = W.node[W.pair_b[p]]; n !== -1; n = W.par[par + n]) P.spine[n] = 1;
}

function forest_draw(P, W) {
  for (let i = 0; i < W.nnode; i++) W.uf[i] = i;
  num_sort(W.pair_ord, W.npair, cmp_pair, W, W.pair_tmp);
  for (let k = 0; k < W.npair; k++) {
    const p = W.pair_ord[k];
    const a = find(W, W.pair_a[p]);
    const b = find(W, W.pair_b[p]);
    if (a === b) continue;
    W.uf[a] = b;
    path_mark(P, W, p);
  }
  for (let i = 0; i < W.nnode; i++) P.spine[W.node[i]] = 1;
}

// ---- the walking distance, eight ways of stepping ----

// The tile n a step s from the tile cc reaches, or -1: a side by the step's bit, a diagonal when its tile walks on the same level and both
// steps round the corner are open.
function step_to(W, cc, s) {
  if (s < 4) return (W.sb[cc] & (1 << s)) === 0 ? -1 : cc + STEP8_DY[s] * PW + STEP8_DX[s];
  const x = (cc % PW) + STEP8_DX[s];
  const y = ((cc / PW) | 0) + STEP8_DY[s];
  if (x < 1 || y < 1 || x > PW - 2 || y > PH - 2) return -1;
  const n = y * PW + x;
  if (W.walk[n] === 0 || W.lvl[n] !== W.lvl[cc]) return -1;
  return corner_open(W.sb[cc], STEP8_DX[s], STEP8_DY[s]) ? n : -1;
}

// Both steps round a diagonal's corner (the side steps by dx and by dy) are open.
function corner_open(bits, dx, dy) {
  return (bits & (1 << (dx === 1 ? 0 : 1))) !== 0 && (bits & (1 << (dy === 1 ? 2 : 3))) !== 0;
}

// The walking distance from the tiles W.srcs[0 .. n) into out (Float32Array). A tile is expanded FLOOD_POPS times at most: the double d + k
// is pushed and the float32 table rounds it up, so on a few shapes two tiles took each other's rounded distance for a shorter one for ever.
function flood8(W, n, out) {
  out.fill(Infinity);
  heap_clear(W.heap);
  W.pops.fill(0);
  for (let i = 0; i < n; i++) {
    out[W.srcs[i]] = 0;
    push_checked(W, W.srcs[i], 0);
  }
  while (W.heap.length > 0) {
    const d = heap_peek_value(W.heap);
    const cc = heap_pop(W.heap);
    if (d > out[cc] || ++W.pops[cc] > FLOOD_POPS) continue;
    for (let s = 0; s < 8; s++) {
      const m = step_to(W, cc, s);
      if (m < 0) continue;
      const nd = d + STEP8_COST[s];
      if (nd < out[m]) {
        out[m] = nd;
        push_checked(W, m, nd);
      }
    }
  }
}

export function land_spine(P, W) {
  nodes_make(P, W);
  W.npair = 0;
  P.spine.fill(0);
  for (let i = 0; i < W.nnode; i++) {
    flood4(W, i);
    pairs_of(W, i);
  }
  forest_draw(P, W);
  for (let i = 0; i < P.entries.n; i++) W.srcs[i] = P.entries.y[i] * PW + P.entries.x[i];
  flood8(W, P.entries.n, P.dent);
  W.nspine = 0;
  for (let i = 0; i < PN; i++) if (P.spine[i] === 1) W.srcs[W.nspine++] = i;
  flood8(W, W.nspine, P.dsp);
}
