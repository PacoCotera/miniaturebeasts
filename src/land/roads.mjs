// The realm's one trail network (the reference's realmRoads, gen7/roads.mjs, pinned f901589), made by layers: bridges -> hubs -> one
// Dijkstra over the cost field, the pairs, the tree, the loops
// (roads-net) -> branches to destinations (roads-dest, roads-branch) -> holes filled with the land's own spots (roads-holes) -> spurs by
// the fork rule (roads-spurs) -> the land's own spots
// along the trail (roads-spots).
// land_roads(I, probes) answers the record R of roads-ctx.mjs; what it holds is read through its counts:
//   hubs h_*, tree (pair indexes tree[0 .. ntree)), loops (loops[0 .. nloops)), the pairs pr_*, bridges br_*, destinations d_*, far
// shores far_*, lists ls_* (first the tree's paths, then the loops',
//   the bridges', then branches, spurs), the ends of spurs be_cells[0 .. nbe), the stuck runs sk_*, stats, over (what a fixed list
// refused), and `g`, the graph of the lists (on, nbr, deg, keys).
import { LK_BRIDGE } from './roads-k.mjs';
import { roads_make } from './roads-ctx.mjs';
import { make_wander, make_side, make_belt } from './roads-fields.mjs';
import { make_bridges } from './roads-bridges.mjs';
import { make_hubs } from './roads-hubs.mjs';
import { make_network } from './roads-net.mjs';
import { copy_dests, add_far_and_bridges } from './roads-dest.mjs';
import { join_dest } from './roads-branch.mjs';
import { reach_start, fill_holes } from './roads-holes.mjs';
import { make_spurs } from './roads-spurs.mjs';
import { spots_start, make_spots } from './roads-spots.mjs';
import { trim_ends } from './roads-trim.mjs';
import { list_begin, list_push, list_end, list_mark } from './roads-lists.mjs';
import { graph_build } from './roads-graph.mjs';

// Each bridge as a list: its end, its water cells, its other end; then every list's cells are marked on the trail.
function add_bridge_lists(R) {
  for (let b = 0; b < R.nbridges; b++) {
    list_begin(R);
    list_push(R, R.br_a[b]);
    for (let i = 0; i < R.br_n[b]; i++) list_push(R, R.br_cells[b * 2 + i]);
    list_push(R, R.br_b[b]);
    list_end(R, LK_BRIDGE);
  }
  for (let i = 0; i < R.nlists; i++) list_mark(R, i, R.on_arr);
}

// The graph of every list now, and the ends (one neighbour) and forks (three or more) in the order the graph's cells first appeared.
function finish(R) {
  const g = graph_build(R.g, R.rw, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
  R.nends = 0;
  R.nforks = 0;
  for (let i = 0; i < g.nkeys; i++) if (g.deg[g.keys[i]] === 1) R.ends[R.nends++] = g.keys[i];
  for (let i = 0; i < g.nkeys; i++) if (g.deg[g.keys[i]] >= 3) R.forks[R.nforks++] = g.keys[i];
  R.stats.hubs = R.nh;
  R.stats.loops = R.nloops;
  R.stats.stuck = R.nstuck;
  R.over += g.over;
}

export function land_roads(I, probes) {
  const R = roads_make(I, probes);
  make_wander(R);
  make_side(R);
  make_belt(R);
  make_bridges(R);
  make_hubs(R);
  make_network(R);
  add_bridge_lists(R);
  copy_dests(R);
  add_far_and_bridges(R);
  const n = R.nd;
  for (let d = 0; d < n; d++) join_dest(R, d);
  reach_start(R);
  fill_holes(R);
  make_spurs(R);
  spots_start(R);
  trim_ends(R);
  make_spots(R);
  trim_ends(R);
  finish(R);
  return R;
}
