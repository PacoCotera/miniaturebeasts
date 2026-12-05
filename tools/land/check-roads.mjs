// The land checker for the realm's trail network (docs/land-maker-port.md, rule 7; job rewrite-land-roads-1).
// It runs the reference's realmRoads, roadGraph and ringDist and the port's land_roads, graph_build and ring_dist on the very input the
// reference made, and compares every key of both results whole
// (but the milliseconds of `stats`: the reference's t_* marks are clock readings, the port reads no clock).
// The inputs are tapped: the reference copy at LAND_REF has one line at the head of planCuts and of realmFeatures in gen7/features.mjs and
// one at the head of realmRoads in gen7/roads.mjs,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', J);
// and realm7(seed) is called on it. The features' record the port reads is made by the port's own land_cuts and land_features on the
// tapped inputs (rewrite-land-features-1 proved them equal),
// and the reference's two probes (edgeOk, bankOk) are wrapped as a named function with its record each.
// equal by arithmetic: roads-step.mjs `R.level[n] > R.level[c]` to `>=` (the call is made only where the two levels differ); the slope
// step's `| 0` dropped (the Int32 store the result goes into truncates the same).
// usage: LAND_REF=<private copy> node tools/land/check-roads.mjs [--all]
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_record } from './ref.mjs';
import { land_cuts } from '../../src/land/features-cuts.mjs';
import { land_features } from '../../src/land/features.mjs';
import { land_roads } from '../../src/land/roads.mjs';
import { graph_make, graph_build, ring_dist_into } from '../../src/land/roads-graph.mjs';
import { SIZE, ROAD_DEST_WORDS, ROAD_HEART_WORDS, ROAD_ID_WORDS, SPOT_WORDS, LK_WORDS, WHY_WORDS, FK_LAND, FK_MARSH, FK_SEA, DK_FAR,
  HEART_LANDMARK } from '../../src/land/roads-k.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';
const KEYS = ['hubs', 'tree', 'loops', 'paths', 'lists', 'kinds', 'bridges', 'dest', 'far', 'on', 'ends', 'forks', 'branchEnds', 'stuck',
  'stats'];

// ---- the port's records in the reference's shape (the words of the kind codes are written only here and by the baker) ----

const run_of = (arr, start, count) => Array.from(arr.subarray(start, start + count));

function view_hubs(roads) {
  const out = [];
  for (let hub = 0; hub < roads.nh; hub++) {
    const hub_view = { c: roads.h_c[hub], slot: [roads.h_sx[hub], roads.h_sy[hub]] };
    if (roads.h_dest[hub]) hub_view.dest = true;
    if (roads.h_bridge[hub] >= 0) hub_view.bridge = 'bridge-' + roads.h_bridge[hub];
    out.push(hub_view);
  }
  return out;
}

const view_pair = (roads, pair) => ({ a: roads.pr_a[pair], b: roads.pr_b[pair], w: roads.pr_w[pair], x: roads.pr_x[pair], y
  : roads.pr_y[pair] });

function view_paths(roads) {
  const out = [];
  for (let i = 0; i < roads.ntree + roads.nloops; i++) {
    const pair = i < roads.ntree ? roads.tree[i] : roads.loops[i - roads.ntree];
    out.push({ a: roads.pr_a[pair], b: roads.pr_b[pair], loop: i >= roads.ntree, cells: run_of(roads.ls_cells, roads.ls_start[i],
      roads.ls_count[i]) });
  }
  return out;
}

function view_bridges(roads) {
  const out = [];
  for (let bridge = 0; bridge < roads.nbridges; bridge++) {
    const cells = Array.from(roads.br_cells.subarray(bridge * 2, bridge * 2 + roads.br_n[bridge]));
    out.push({ id: 'bridge-' + bridge, cells, ends: [roads.br_a[bridge], roads.br_b[bridge]], axis: roads.br_axis[bridge],
      mid: roads.br_cells[bridge * 2], around: roads.br_around[bridge], body: -1 });
  }
  return out;
}

function feature_id(fk, fn) {
  return fk === FK_LAND || fk === FK_MARSH || fk === FK_SEA ? ROAD_ID_WORDS[fk] : ROAD_ID_WORDS[fk] + '-' + fn;
}

function view_dest(roads, i) {
  const dest = { kind: ROAD_DEST_WORDS[roads.d_kind[i]], c: roads.d_c[i], feature: feature_id(roads.d_fk[i], roads.d_fn[i]),
    index: roads.d_index[i], heart: ROAD_HEART_WORDS[roads.d_heart[i]] };
  if (roads.d_foot[i]) dest.foot = true;
  if (roads.d_spot[i]) dest.spot = SPOT_WORDS[roads.d_spot[i]];
  if (roads.d_along[i]) dest.along = true;
  if (roads.d_branch[i]) dest.branch = true;
  return dest;
}

// A far shore is the same object as its destination in the reference: it shows the branch the destination got.
function view_far(roads) {
  const out = [];
  for (let i = 0; i < roads.nfar; i++) {
    const dest = { kind: ROAD_DEST_WORDS[DK_FAR], c: roads.far_c[i], feature: 'lake-' + roads.far_body[i], index: 0,
      heart: ROAD_HEART_WORDS[HEART_LANDMARK] };
    if (roads.far_dest[i] >= 0 && roads.d_branch[roads.far_dest[i]]) dest.branch = true;
    out.push(dest);
  }
  return out;
}

function view_stats(roads) {
  const stats = { ...roads.stats };
  if (stats.bridgesMoved === 0) delete stats.bridgesMoved;
  return stats;
}

function view_result(roads) {
  const lists = [];
  const kinds = [];
  for (let i = 0; i < roads.nlists; i++) {
    lists.push(run_of(roads.ls_cells, roads.ls_start[i], roads.ls_count[i]));
    kinds.push(LK_WORDS[roads.ls_kind[i]]);
  }
  const dest = [];
  for (let i = 0; i < roads.nd; i++) dest.push(view_dest(roads, i));
  const stuck = [];
  for (let i = 0; i < roads.nstuck; i++) stuck.push({ from: roads.sk_from[i], to: roads.sk_to[i], len: roads.sk_len[i], why
    : WHY_WORDS[roads.sk_why[i]] });
  return {
    hubs: view_hubs(roads), tree: Array.from(roads.tree.subarray(0, roads.ntree), (pair) => view_pair(roads, pair)),
      loops: Array.from(roads.loops.subarray(0, roads.nloops), (pair) => view_pair(roads, pair)),
    paths: view_paths(roads), lists, kinds, bridges: view_bridges(roads), dest, far: view_far(roads), on: roads.g.on,
      ends: Array.from(roads.ends.subarray(0, roads.nends)),
    forks: Array.from(roads.forks.subarray(0, roads.nforks)), branchEnds: Array.from(roads.be_cells.subarray(0, roads.nbe)), stuck, stats
      : view_stats(roads),
  };
}

// roadGraph's E (in order of insertion) and adj (Map entries in order of insertion), for the reference's and for the port's graph.
const view_graph = {
  ref: (wg) => ({ E: Array.from(wg.E), adj: Array.from(wg.adj.entries()) }),
  port: (graph) => {
    const edge_keys = [];
    for (let k = 0; k < graph.ne; k++) edge_keys.push(graph.ea[k] * 16384 + graph.eb[k]);
    const adj = [];
    for (let i = 0; i < graph.nkeys; i++) adj.push([graph.keys[i], run_of(graph.nbr, graph.keys[i] * 4, graph.deg[graph.keys[i]])]);
    return { E: edge_keys, adj };
  },
};

// ---- the reference ----

async function open_gen7() {
  const root = ref_root().replace(/\/$/, '') + GEN7;
  const region = await import(pathToFileURL(root + 'region.mjs').href);
  const roads = await import(pathToFileURL(root + 'roads.mjs').href);
  return { region, roads };
}

// A copy of what the reference handed over: arrays cloned, plain data cloned whole, functions kept; the seat
// function of the features' input as a byte a cell.
function clone_input(input) {
  const out = {};
  for (const k of Object.keys(input)) {
    if (ArrayBuffer.isView(input[k])) out[k] = input[k].slice();
    else out[k] = typeof input[k] === 'function' ? input[k] : structuredClone(input[k]);
  }
  if (typeof input.seat === 'function') {
    out.seat = new Uint8Array(input.RW * input.RH);
    for (let cell = 0; cell < out.seat.length; cell++) out.seat[cell] = input.seat(cell) ? 1 : 0;
  }
  return out;
}

function tap_realm(gen, seed) {
  const taps = [];
  globalThis.LAND_TAP = (name, input) => taps.push({ name, J: clone_input(input) });
  gen.region.realm7(seed);
  globalThis.LAND_TAP = null;
  return taps;
}

function plain(x) {
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.keys(x).map((k) => [k, plain(x[k])]));
  return x;
}

// The reference's probes wrapped: a named function with its record (the checker hands the port the same functions the reference calls).
function probe_call(first, second, rec) {
  return rec.fn(first, second);
}

function probes_of(input) {
  return {
    edge_fn: input.edgeOk ? probe_call : null, edge_rec: { fn: input.edgeOk }, bank_fn: input.bankOk ? probe_call : null, bank_rec: { fn
      : input.bankOk },
  };
}

// The port's input: the reference's arrays, with the features' record made by the port from the tapped features input.
function port_input(input, features) {
  return { seed: input.seed, rw: input.RW, rh: input.RH, mw: input.MW, mh: input.MH, walk: input.walk, ford: input.ford, land: input.land,
    level: input.level, comp: input.comp, e: input.e, stair: input.stair, coast: input.coast, F: features };
}

function features_of(taps) {
  let cuts = null;
  let features = null;
  for (const tap_entry of taps) {
    if (tap_entry.name === 'planCuts') cuts = land_cuts(tap_entry.J);
    if (tap_entry.name === 'realmFeatures') features = land_features({ ...tap_entry.J, cuts });
  }
  return features;
}

const HIGH = {};
function note(name, count) {
  HIGH[name] = Math.max(HIGH[name] || 0, count);
}

function note_sizes(roads) {
  const sizes = {
    HUBS: roads.nh, PAIRS: roads.hw_pairs, LOOPS: roads.hw_loops, BRIDGES: roads.nbridges, BR_CANDS: roads.nbc,
      HUB_CANDS: roads.hw_hub_cands, LISTS: roads.nlists, LIST_CELLS: Math.max(roads.ncells, roads.nrcells),
    DESTS: roads.nd, FAR: roads.nfar, RUNS: roads.hw_runs, STUCK: roads.hw_stuck, TREE_DEG: roads.hw_tree_deg, PATH: roads.hw_path, SHORE
      : roads.hw_shore,
  };
  for (const k of Object.keys(sizes)) note(k, sizes[k]);
  note('over', roads.over + roads.heap.refused);
}

// roadGraph and ringDist of the reference and of the port on the lists of the result.
function check_graph(gen, want, roads, input) {
  const nr = input.RW * input.RH;
  const wg = gen.roads.roadGraph(nr, input.RW, want.lists);
  const graph = graph_build(graph_make(nr), input.RW, roads.nlists, roads.ls_start, roads.ls_count, roads.ls_cells);
  const want_graph = plain({ on: wg.on, ...view_graph.ref(wg) });
  const got_graph = plain({ on: graph.on, ...view_graph.port(graph) });
  const difference = diff_record(want_graph, got_graph, 'graph');
  if (difference) return difference;
  const ra = Array.from(gen.roads.ringDist(wg.on, input.RW, input.RH));
  return diff_record(ra, Array.from(ring_dist_into(new Int16Array(nr), new Int32Array(nr), graph.on, input.RW, input.RH)), 'ringDist');
}

function check_seed(gen, seed) {
  const taps = tap_realm(gen, seed);
  const tap = taps.find((tap_entry) => tap_entry.name === 'realmRoads');
  if (!tap || !taps.some((tap_entry) => tap_entry.name === 'planCuts') || !taps.some((tap_entry) => tap_entry.name === 'realmFeatures'))
    return { key: 'no realmRoads, planCuts or realmFeatures tap', index: -1 };
  const features = features_of(taps);
  const input = tap.J;
  const want = plain(gen.roads.realmRoads(clone_input(input)));
  for (const k of Object.keys(want.stats)) if (k.startsWith('t_')) delete want.stats[k];
  const roads = land_roads(port_input(input, features), probes_of(input));
  note_sizes(roads);
  const got = plain(view_result(roads));
  // The reference's paths keep the tree's cells as they were made; trimEnds
  // then cuts the lists (not the paths). The port keeps no second copy
  // of them, so the paths are compared by their pair and the cut cells by the lists key.
  for (const result of [want, got]) for (const path of result.paths) delete path.cells;
  for (const k of KEYS) {
    const difference = diff_record(want[k], got[k], k);
    if (difference) return difference;
  }
  return check_graph(gen, want, roads, input);
}

async function main() {
  const gen = await open_gen7();
  const lines = [];
  const log = console.log;
  console.log = (line) => lines.push(line);
  const code = await run_module('roads', seeds_of(process.argv.includes('--all'), 'roads'), (seed) => check_seed(gen, seed));
  console.log = log;
  if (HIGH.HUBS === undefined) {
    console.log('no tap fired: LAND_REF must be a private copy with the three tap lines (bash tools/land/ref-make.sh <dir>; now '
      + ref_root() + ')');
    process.exit(2);
  }
  console.log('list sizes, the largest count reached beside its fixed size (roads-k.mjs SIZE):');
  console.log(Object.keys(SIZE).map((k) => `${k} ${HIGH[k] || 0}/${SIZE[k]}`).join(', '));
  console.log('lists that passed their size (never grown): ' + (HIGH.over || 0));
  console.log(lines[0]);
  parts_line('roads', ['roads', 'graph']);
  process.exit(code);
}

main();
