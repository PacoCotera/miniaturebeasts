// The trail network proper: one multi-source Dijkstra over the cost field (each cell learns its nearest hub), the pairs of hubs whose
// catchments touch, Kruskal's tree over them, the worst detours
// made loops, and the paths traced into the lists; made again (at most NET_ROUNDS times) while the edge probe closes a crossing a path
// uses.
import { P, SIZE, FAR, NET_ROUNDS, LK_TREE, LK_LOOP } from './roads-k.mjs';
import { rheap_push, rheap_pop, rheap_clear } from './roads-heap.mjs';
import { road_step, cross_ok } from './roads-step.mjs';
import { list_begin, list_push, list_end } from './roads-lists.mjs';
import { edge_slot } from './roads-graph.mjs';
import { slot_of } from './roads-ctx.mjs';
import { nb_at, cheb } from './features-grid.mjs';
import { num_sort } from './num.mjs';

function relax(R, c, d) {
  for (let s = 0; s < 4; s++) {
    const n = nb_at(R, c, s);
    if (n < 0) continue;
    const k = road_step(R, c, n);
    if (k < 0) continue;
    const nd = d + k;
    if (nd >= R.dist[n]) continue;
    R.dist[n] = nd;
    R.owner[n] = R.owner[c];
    R.prev[n] = c;
    rheap_push(R.heap, nd, n);
  }
}

// Every cell's distance, nearest hub and the step it came by.
function dijkstra(R) {
  R.dist.fill(FAR);
  R.owner.fill(-1);
  R.prev.fill(-1);
  rheap_clear(R.heap);
  for (let i = 0; i < R.nh; i++) {
    R.dist[R.h_c[i]] = 0;
    R.owner[R.h_c[i]] = i;
    rheap_push(R.heap, 0, R.h_c[i]);
  }
  while (R.heap.n > 0) {
    const c = rheap_pop(R.heap);
    if (R.heap.top <= R.dist[c]) relax(R, c, R.heap.top);
  }
}

// The entry of the pair `key` to write: the existing one if (w, c) is cheaper (the lower cell on a tie), a new one if there is none, else
// -1.
function pair_slot(R, key, w, c) {
  let cur = R.pair_at[key];
  if (cur >= 0) return w < R.pr_w[cur] || (w === R.pr_w[cur] && c < R.pr_x[cur]) ? cur : -1;
  if (R.np >= SIZE.PAIRS) {
    R.over++;
    return -1;
  }
  cur = R.np++;
  R.pair_at[key] = cur;
  return cur;
}

// One candidate pair across the edge c-n of two catchments: the cheapest meeting of each pair of hubs (ties by the lower cell).
function pair_from(R, c, n) {
  if ((n === c + 1 && c % R.rw === R.rw - 1) || n >= R.nr || R.owner[n] < 0 || R.owner[n] === R.owner[c]) return;
  const k1 = road_step(R, c, n);
  const k2 = road_step(R, n, c);
  if (k1 < 0 && k2 < 0) return;
  const w = R.dist[c] + R.dist[n] + Math.max(k1, k2);
  const a = Math.min(R.owner[c], R.owner[n]);
  const b = Math.max(R.owner[c], R.owner[n]);
  const cur = pair_slot(R, a * SIZE.HUBS + b, w, c);
  if (cur < 0) return;
  R.pr_a[cur] = a;
  R.pr_b[cur] = b;
  R.pr_w[cur] = w;
  R.pr_x[cur] = c;
  R.pr_y[cur] = n;
}

function find_pairs(R) {
  for (let i = 0; i < R.np; i++) R.pair_at[R.pr_a[i] * SIZE.HUBS + R.pr_b[i]] = -1;
  R.np = 0;
  for (let c = 0; c < R.nr; c++) {
    if (R.owner[c] < 0) continue;
    pair_from(R, c, c + 1);
    pair_from(R, c, c + R.rw);
  }
}

// The pairs by cost, then the lower hub, then the other (the reference's `pairs.sort`).
function cmp_pair(i, j, R) {
  return (R.pr_w[i] - R.pr_w[j]) || (R.pr_a[i] - R.pr_a[j]) || (R.pr_b[i] - R.pr_b[j]);
}

function find_root(R, i0) {
  let i = i0;
  while (R.up[i] !== i) {
    R.up[i] = R.up[R.up[i]];
    i = R.up[i];
  }
  return i;
}

// Kruskal: the pairs that join two parts are the tree, the others (in the same order) the rest; the tree's neighbours by hub.
function kruskal(R) {
  for (let i = 0; i < R.np; i++) R.pr_order[i] = i;
  num_sort(R.pr_order, R.np, cmp_pair, R, R.pr_tmp);
  for (let i = 0; i < R.nh; i++) R.up[i] = i;
  R.ntree = 0;
  R.nrest = 0;
  for (let t = 0; t < R.np; t++) {
    const p = R.pr_order[t];
    const ra = find_root(R, R.pr_a[p]);
    const rb = find_root(R, R.pr_b[p]);
    if (ra === rb) {
      R.rest[R.nrest++] = p;
    } else {
      R.up[ra] = rb;
      R.tree[R.ntree++] = p;
    }
  }
}

function tree_link(R, a, b, w) {
  const k = R.t_deg[a]++;
  if (k >= SIZE.TREE_DEG) {
    R.over++;
    R.t_deg[a]--;
    return;
  }
  R.t_to[a * SIZE.TREE_DEG + k] = b;
  R.t_w[a * SIZE.TREE_DEG + k] = w;
  if (k + 1 > R.hw_tree_deg) R.hw_tree_deg = k + 1;
}

function tree_adjacency(R) {
  R.t_deg.fill(0);
  for (let t = 0; t < R.ntree; t++) {
    const p = R.tree[t];
    tree_link(R, R.pr_a[p], R.pr_b[p], R.pr_w[p]);
    tree_link(R, R.pr_b[p], R.pr_a[p], R.pr_w[p]);
  }
}

// The way between hubs s and t along the tree (the sum of its pairs' costs), or -1 when they are in two parts. The tree has one path
// between two hubs, so the order of the walk does not show.
function tree_dist(R, s, t) {
  R.t_seen.fill(0);
  R.t_d[s] = 0;
  R.t_seen[s] = 1;
  R.t_stack[0] = s;
  let sp = 1;
  while (sp > 0) {
    const u = R.t_stack[--sp];
    if (u === t) return R.t_d[u];
    for (let k = 0; k < R.t_deg[u]; k++) {
      const v = R.t_to[u * SIZE.TREE_DEG + k];
      if (R.t_seen[v]) continue;
      R.t_seen[v] = 1;
      R.t_d[v] = R.t_d[u] + R.t_w[u * SIZE.TREE_DEG + k];
      R.t_stack[sp++] = v;
    }
  }
  return -1;
}

// The loop candidates: a non-tree pair whose way round the tree is LOOP_RATIO tenths of the direct pair or more.
function loop_cands(R) {
  R.nlc = 0;
  for (let i = 0; i < R.nrest; i++) {
    const p = R.rest[i];
    const td = tree_dist(R, R.pr_a[p], R.pr_b[p]);
    if (td <= 0 || td * 10 < P.LOOP_RATIO * R.pr_w[p]) continue;
    R.lc_p[R.nlc] = p;
    R.lc_td[R.nlc++] = td;
  }
}

// The worst detour first (the tree's way against the pair's cost, compared by cross products), the cheaper pair on a tie.
function cmp_loop(i, j, R) {
  const wi = R.pr_w[R.lc_p[i]];
  const wj = R.pr_w[R.lc_p[j]];
  if (R.lc_td[j] * wi === R.lc_td[i] * wj) return wi - wj;
  return R.lc_td[j] * wi - R.lc_td[i] * wj;
}

function loop_apart(R, m) {
  for (let l = 0; l < R.nloops; l++) if (cheb(R, R.pr_x[R.loops[l]], m) < P.LOOP_GAP) return false;
  return true;
}

function pick_loops(R) {
  R.per_slot.fill(0);
  R.nloops = 0;
  for (let i = 0; i < R.nlc; i++) R.lc_order[i] = i;
  num_sort(R.lc_order, R.nlc, cmp_loop, R, R.lc_tmp);
  for (let t = 0; t < R.nlc; t++) {
    if (R.nloops >= P.LOOPS) break;
    const p = R.lc_p[R.lc_order[t]];
    const s = slot_of(R, R.pr_x[p]);
    if (R.per_slot[s] >= P.LOOP_REGION || !loop_apart(R, R.pr_x[p])) continue;
    R.loops[R.nloops++] = p;
    R.per_slot[s]++;
  }
}

// The cells from c back to its hub along `prev` (c first).
function walk_back(R, c) {
  for (let v = c; v >= 0; v = R.prev[v]) list_push(R, v);
}

// The path of a pair: the cells from its hub a to the meeting x, then from y to its hub b.
function trace_path(R, p, kind) {
  list_begin(R);
  walk_back(R, R.pr_x[p]);
  for (let i = R.lb, j = R.ncells - 1; i < j; i++, j--) {
    const t = R.ls_cells[i];
    R.ls_cells[i] = R.ls_cells[j];
    R.ls_cells[j] = t;
  }
  walk_back(R, R.pr_y[p]);
  list_end(R, kind);
}

// The network once: the tree's paths, then the loops', as the first lists.
function make_net(R) {
  dijkstra(R);
  find_pairs(R);
  kruskal(R);
  tree_adjacency(R);
  loop_cands(R);
  pick_loops(R);
  R.hw_pairs = Math.max(R.hw_pairs, R.np);
  R.hw_loops = Math.max(R.hw_loops, R.nloops);
  R.nlists = 0;
  R.ncells = 0;
  for (let t = 0; t < R.ntree; t++) trace_path(R, R.tree[t], LK_TREE);
  for (let t = 0; t < R.nloops; t++) trace_path(R, R.loops[t], LK_LOOP);
}

// Closes every crossing of the paths the probe refuses; answers how many it closed.
function close_crossings(R) {
  let bad = 0;
  for (let i = 0; i < R.nlists; i++) {
    for (let j = 1; j < R.ls_count[i]; j++) {
      const a = R.ls_cells[R.ls_start[i] + j - 1];
      const b = R.ls_cells[R.ls_start[i] + j];
      if (cross_ok(R, a, b) || R.blocked[edge_slot(a, b)]) continue;
      R.blocked[edge_slot(a, b)] = 1;
      R.nblocked++;
      bad++;
    }
  }
  return bad;
}

// The edge probe's rounds: the network is made again while a path crosses an edge the probe refuses.
export function make_network(R) {
  make_net(R);
  R.stats.edgeRounds = 0;
  for (let round = 0; round < NET_ROUNDS; round++) {
    if (close_crossings(R) === 0) break;
    make_net(R);
    R.stats.edgeRounds++;
  }
  R.stats.edgesBlocked = R.nblocked;
  R.stats.probedNet = R.nprobed;
}
