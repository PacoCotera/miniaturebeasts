// The land checker for the realm's trail network (docs/land-maker-port.md, rule 7; job rewrite-land-roads-1).
// It runs the reference's realmRoads, roadGraph and ringDist and the port's land_roads, graph_build and ring_dist on the very input the reference made, and compares every key of both results whole
// (but the milliseconds of `stats`: the reference's t_* marks are clock readings, the port reads no clock).
// The inputs are tapped: the reference copy at LAND_REF has one line at the head of planCuts and of realmFeatures in gen7/features.mjs and one at the head of realmRoads in gen7/roads.mjs,
//   if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', J);
// and realm7(seed) is called on it. The features' record the port reads is made by the port's own land_cuts and land_features on the tapped inputs (rewrite-land-features-1 proved them equal),
// and the reference's two probes (edgeOk, bankOk) are wrapped as a named function with its record each.
// equal by arithmetic: roads-step.mjs `R.level[n] > R.level[c]` to `>=` (the call is made only where the two levels differ); the slope step's `| 0` dropped (the Int32 store the result goes into truncates the same).
// usage: LAND_REF=<private copy> node tools/land/check-roads.mjs [--all]
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line, diff_record } from './ref.mjs';
import { land_cuts } from '../../src/land/features-cuts.mjs';
import { land_features } from '../../src/land/features.mjs';
import { land_roads } from '../../src/land/roads.mjs';
import { graph_make, graph_build, ring_dist_into } from '../../src/land/roads-graph.mjs';
import { SIZE, ROAD_DEST_WORDS, ROAD_HEART_WORDS, ROAD_ID_WORDS, SPOT_WORDS, LK_WORDS, WHY_WORDS, FK_LAND, FK_MARSH, FK_SEA, DK_FAR, HEART_LANDMARK } from '../../src/land/roads-k.mjs';

const GEN7 = '/prototypes/exploration/src/gen7/';
const KEYS = ['hubs', 'tree', 'loops', 'paths', 'lists', 'kinds', 'bridges', 'dest', 'far', 'on', 'ends', 'forks', 'branchEnds', 'stuck', 'stats'];

// ---- the port's records in the reference's shape (the words of the kind codes are written only here and by the baker) ----

const run_of = (arr, start, count) => Array.from(arr.subarray(start, start + count));

function view_hubs(R) {
  const out = [];
  for (let h = 0; h < R.nh; h++) {
    const o = { c: R.h_c[h], slot: [R.h_sx[h], R.h_sy[h]] };
    if (R.h_dest[h]) o.dest = true;
    if (R.h_bridge[h] >= 0) o.bridge = 'bridge-' + R.h_bridge[h];
    out.push(o);
  }
  return out;
}

const view_pair = (R, p) => ({ a: R.pr_a[p], b: R.pr_b[p], w: R.pr_w[p], x: R.pr_x[p], y: R.pr_y[p] });

function view_paths(R) {
  const out = [];
  for (let i = 0; i < R.ntree + R.nloops; i++) {
    const p = i < R.ntree ? R.tree[i] : R.loops[i - R.ntree];
    out.push({ a: R.pr_a[p], b: R.pr_b[p], loop: i >= R.ntree, cells: run_of(R.ls_cells, R.ls_start[i], R.ls_count[i]) });
  }
  return out;
}

function view_bridges(R) {
  const out = [];
  for (let b = 0; b < R.nbridges; b++) {
    const cells = Array.from(R.br_cells.subarray(b * 2, b * 2 + R.br_n[b]));
    out.push({ id: 'bridge-' + b, cells, ends: [R.br_a[b], R.br_b[b]], axis: R.br_axis[b], mid: R.br_cells[b * 2], around: R.br_around[b], body: -1 });
  }
  return out;
}

function feature_id(fk, fn) {
  return fk === FK_LAND || fk === FK_MARSH || fk === FK_SEA ? ROAD_ID_WORDS[fk] : ROAD_ID_WORDS[fk] + '-' + fn;
}

function view_dest(R, i) {
  const d = { kind: ROAD_DEST_WORDS[R.d_kind[i]], c: R.d_c[i], feature: feature_id(R.d_fk[i], R.d_fn[i]), index: R.d_index[i], heart: ROAD_HEART_WORDS[R.d_heart[i]] };
  if (R.d_foot[i]) d.foot = true;
  if (R.d_spot[i]) d.spot = SPOT_WORDS[R.d_spot[i]];
  if (R.d_along[i]) d.along = true;
  if (R.d_branch[i]) d.branch = true;
  return d;
}

// A far shore is the same object as its destination in the reference: it shows the branch the destination got.
function view_far(R) {
  const out = [];
  for (let i = 0; i < R.nfar; i++) {
    const d = { kind: ROAD_DEST_WORDS[DK_FAR], c: R.far_c[i], feature: 'lake-' + R.far_body[i], index: 0, heart: ROAD_HEART_WORDS[HEART_LANDMARK] };
    if (R.far_dest[i] >= 0 && R.d_branch[R.far_dest[i]]) d.branch = true;
    out.push(d);
  }
  return out;
}

function view_stats(R) {
  const s = { ...R.stats };
  if (s.bridgesMoved === 0) delete s.bridgesMoved;
  return s;
}

function view_result(R) {
  const lists = [];
  const kinds = [];
  for (let i = 0; i < R.nlists; i++) {
    lists.push(run_of(R.ls_cells, R.ls_start[i], R.ls_count[i]));
    kinds.push(LK_WORDS[R.ls_kind[i]]);
  }
  const dest = [];
  for (let i = 0; i < R.nd; i++) dest.push(view_dest(R, i));
  const stuck = [];
  for (let i = 0; i < R.nstuck; i++) stuck.push({ from: R.sk_from[i], to: R.sk_to[i], len: R.sk_len[i], why: WHY_WORDS[R.sk_why[i]] });
  return {
    hubs: view_hubs(R), tree: Array.from(R.tree.subarray(0, R.ntree), (p) => view_pair(R, p)), loops: Array.from(R.loops.subarray(0, R.nloops), (p) => view_pair(R, p)),
    paths: view_paths(R), lists, kinds, bridges: view_bridges(R), dest, far: view_far(R), on: R.g.on, ends: Array.from(R.ends.subarray(0, R.nends)),
    forks: Array.from(R.forks.subarray(0, R.nforks)), branchEnds: Array.from(R.be_cells.subarray(0, R.nbe)), stuck, stats: view_stats(R),
  };
}

// roadGraph's E (in order of insertion) and adj (Map entries in order of insertion), for the reference's and for the port's graph.
const view_graph = {
  ref: (wg) => ({ E: Array.from(wg.E), adj: Array.from(wg.adj.entries()) }),
  port: (g) => {
    const E = [];
    for (let k = 0; k < g.ne; k++) E.push(g.ea[k] * 16384 + g.eb[k]);
    const adj = [];
    for (let i = 0; i < g.nkeys; i++) adj.push([g.keys[i], run_of(g.nbr, g.keys[i] * 4, g.deg[g.keys[i]])]);
    return { E, adj };
  },
};

// ---- the reference ----

async function open_gen7() {
  const root = ref_root().replace(/\/$/, '') + GEN7;
  const region = await import(pathToFileURL(root + 'region.mjs').href);
  const roads = await import(pathToFileURL(root + 'roads.mjs').href);
  return { region, roads };
}

// A copy of what the reference handed over: arrays cloned, plain data cloned whole, functions kept; the seat function of the features' input as a byte a cell.
function clone_input(J) {
  const out = {};
  for (const k of Object.keys(J)) {
    if (ArrayBuffer.isView(J[k])) out[k] = J[k].slice();
    else out[k] = typeof J[k] === 'function' ? J[k] : structuredClone(J[k]);
  }
  if (typeof J.seat === 'function') {
    out.seat = new Uint8Array(J.RW * J.RH);
    for (let c = 0; c < out.seat.length; c++) out.seat[c] = J.seat(c) ? 1 : 0;
  }
  return out;
}

function tap_realm(gen, seed) {
  const taps = [];
  globalThis.LAND_TAP = (name, J) => taps.push({ name, J: clone_input(J) });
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
function probe_call(a, b, rec) {
  return rec.fn(a, b);
}

function probes_of(I) {
  return {
    edge_fn: I.edgeOk ? probe_call : null, edge_rec: { fn: I.edgeOk }, bank_fn: I.bankOk ? probe_call : null, bank_rec: { fn: I.bankOk },
  };
}

// The port's input: the reference's arrays, with the features' record made by the port from the tapped features input.
function port_input(I, F) {
  return { seed: I.seed, rw: I.RW, rh: I.RH, mw: I.MW, mh: I.MH, walk: I.walk, ford: I.ford, land: I.land, level: I.level, comp: I.comp, e: I.e, stair: I.stair, coast: I.coast, F };
}

function features_of(taps) {
  let cuts = null;
  let F = null;
  for (const t of taps) {
    if (t.name === 'planCuts') cuts = land_cuts(t.J);
    if (t.name === 'realmFeatures') F = land_features({ ...t.J, cuts });
  }
  return F;
}

const HIGH = {};
function note(name, n) {
  HIGH[name] = Math.max(HIGH[name] || 0, n);
}

function note_sizes(R) {
  const sizes = {
    HUBS: R.nh, PAIRS: R.hw_pairs, LOOPS: R.hw_loops, BRIDGES: R.nbridges, BR_CANDS: R.nbc, HUB_CANDS: R.hw_hub_cands, LISTS: R.nlists, LIST_CELLS: Math.max(R.ncells, R.nrcells),
    DESTS: R.nd, FAR: R.nfar, RUNS: R.hw_runs, STUCK: R.hw_stuck, TREE_DEG: R.hw_tree_deg, PATH: R.hw_path, SHORE: R.hw_shore,
  };
  for (const k of Object.keys(sizes)) note(k, sizes[k]);
  note('over', R.over + R.heap.refused);
}

// roadGraph and ringDist of the reference and of the port on the lists of the result.
function check_graph(gen, want, R, I) {
  const nr = I.RW * I.RH;
  const wg = gen.roads.roadGraph(nr, I.RW, want.lists);
  const g = graph_build(graph_make(nr), I.RW, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
  const a = plain({ on: wg.on, ...view_graph.ref(wg) });
  const b = plain({ on: g.on, ...view_graph.port(g) });
  const d = diff_record(a, b, 'graph');
  if (d) return d;
  const ra = Array.from(gen.roads.ringDist(wg.on, I.RW, I.RH));
  return diff_record(ra, Array.from(ring_dist_into(new Int16Array(nr), new Int32Array(nr), g.on, I.RW, I.RH)), 'ringDist');
}

function check_seed(gen, seed) {
  const taps = tap_realm(gen, seed);
  const tap = taps.find((t) => t.name === 'realmRoads');
  if (!tap || !taps.some((t) => t.name === 'planCuts') || !taps.some((t) => t.name === 'realmFeatures')) return { key: 'no realmRoads, planCuts or realmFeatures tap', index: -1 };
  const F = features_of(taps);
  const I = tap.J;
  const want = plain(gen.roads.realmRoads(clone_input(I)));
  for (const k of Object.keys(want.stats)) if (k.startsWith('t_')) delete want.stats[k];
  const R = land_roads(port_input(I, F), probes_of(I));
  note_sizes(R);
  const got = plain(view_result(R));
  for (const k of KEYS) {
    const d = diff_record(want[k], got[k], k);
    if (d) return d;
  }
  return check_graph(gen, want, R, I);
}

async function main() {
  const gen = await open_gen7();
  const lines = [];
  const log = console.log;
  console.log = (s) => lines.push(s);
  const code = await run_module('roads', seeds_of(process.argv.includes('--all'), 'roads'), (seed) => check_seed(gen, seed));
  console.log = log;
  if (HIGH.HUBS === undefined) {
    console.log('no tap fired: LAND_REF must be a private copy with the three tap lines (bash tools/land/ref-make.sh <dir>; now ' + ref_root() + ')');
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
