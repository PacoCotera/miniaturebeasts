// The record the trail network is made in (the reference's realmRoads keeps all of this in one function's closure), and the small reads
// every layer shares.
// I: seed, rw, rh, mw, mh, walk, ford, land, level, comp, e (Int16Array, height x 1000), stair, coast (arrays a cell), F (the record
// land_features made: its destinations, bodies, streams, escarpments and range ids), probes: { edge_fn, edge_rec, bank_fn, bank_rec }
// (a named function with its record each; fn(a, b, rec) answers whether it passes; fn null means no probe).
// The grid fields rw, rh, nr stand where features-grid.mjs reads them, so the record is the grid its helpers (nb_at, cheb) are given.
import { SIZE, SEED_NAME } from './roads-k.mjs';
import { rheap_new } from './roads-heap.mjs';
import { graph_make } from './roads-graph.mjs';
import { noise_sub_seed } from './noise-q.mjs';

export function road_h32(a, b, c) {
  let m = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  m = Math.imul(m ^ (b | 0) ^ (m >>> 13), 0xc2b2ae35) >>> 0;
  m = Math.imul(m ^ (c | 0) ^ (m >>> 16), 0x27d4eb2f) >>> 0;
  return (m ^ (m >>> 15)) >>> 0;
}

export function rim_of(R, c) {
  const x = c % R.rw;
  const y = (c / R.rw) | 0;
  return Math.min(x, y, R.rw - 1 - x, R.rh - 1 - y);
}

export function deep_water(R, c) {
  return R.land[c] === 4 && !R.ford[c];
}

export function walk_b(R, c) {
  return R.walk[c] || R.baxis[c] > 0;
}

// The region slot of a cell, row by row.
export function slot_of(R, c) {
  return Math.floor(((c / R.rw) | 0) / R.mh) * R.na + Math.floor((c % R.rw) / R.mw);
}

const u8 = (n) => new Uint8Array(n);
const i16 = (n) => new Int16Array(n);
const i32 = (n) => new Int32Array(n);

// The cell arrays (a byte, a short or an int a cell); the ones that stand for a Map or a Set start at their "not in" value.
function make_cells(nr) {
  return {
    wander: u8(nr), side: u8(nr), belt: u8(nr), baxis: u8(nr), dist: i32(nr), owner: i32(nr), prev: i32(nr), on_arr: u8(nr),
    reach: i16(nr).fill(-1), is_dest: u8(nr), near3: u8(nr), cov: u8(nr), skip: u8(nr), stair_up: u8(nr),
    pv: i32(nr).fill(-2), q_cell: i32(nr), q_k: i32(nr), pv2: i32(nr).fill(-2), q2: i32(nr), seen_u: u8(nr), seen_e: u8(nr * 2),
    st_at: i32(nr).fill(-1), st_i: i32(nr), body_at: i32(nr).fill(-1), face_esc: i32(nr).fill(-1), dd: i16(nr), d0: i16(nr),
    ring_q: i32(nr), wet: u8(nr), shore_mark: u8(nr), blocked: u8(nr * 2), probed: u8(nr * 2), places: i32(nr), bq: i32(nr),
    bdist: i16(nr).fill(-1), slot_used: u8(nr), ends: i32(nr), forks: i32(nr), be_mark: u8(nr),
    dest_at: i32(nr).fill(-1), tr_gone: u8(nr), tr_arm: i32(nr),
  };
}

// The lists of the trail (see roads-lists.mjs) and the scratch paths: a branch found (bt_*), the best spot's branch (best_cells),
// a stretch of trail (path), a lake's shore.
function make_lists() {
  return {
    nlists: 0, ncells: 0, lb: 0, ls_start: i32(SIZE.LISTS), ls_count: i32(SIZE.LISTS), ls_kind: u8(SIZE.LISTS),
    ls_cells: i32(SIZE.LIST_CELLS),
    bt_cells: i32(SIZE.PATH), bt_n: 0, best_cells: i32(SIZE.PATH), path: i32(SIZE.PATH), path_n: 0,
    shore: i32(SIZE.SHORE), shore_tmp: i32(SIZE.SHORE), shore_cmp: i32(SIZE.SHORE), nshore: 0, one: i32(1),
    nruns: 0, nrcells: 0, run_start: i32(SIZE.RUNS), run_count: i32(SIZE.RUNS), run_cells: i32(SIZE.LIST_CELLS),
    tr_n: 0, tr_cells: i32(SIZE.LIST_CELLS), tr_start: i32(SIZE.LISTS), tr_count: i32(SIZE.LISTS), tr_kind: u8(SIZE.LISTS),
  };
}

function make_hubs() {
  return {
    nh: 0, h_c: i32(SIZE.HUBS), h_sx: i32(SIZE.HUBS), h_sy: i32(SIZE.HUBS), h_dest: u8(SIZE.HUBS), h_bridge: i32(SIZE.HUBS),
    nhc: 0, hc_c: i32(SIZE.HUB_CANDS), hc_sc: i32(SIZE.HUB_CANDS), hc_order: i32(SIZE.HUB_CANDS), hc_tmp: i32(SIZE.HUB_CANDS),
  };
}

function make_bridges() {
  const nc = SIZE.BR_CANDS;
  return {
    nbridges: 0, br_a: i32(SIZE.BRIDGES), br_b: i32(SIZE.BRIDGES), br_n: u8(SIZE.BRIDGES), br_cells: i32(SIZE.BRIDGES * 2),
    br_axis: u8(SIZE.BRIDGES), br_around: i32(SIZE.BRIDGES), span: i32(2), span_n: 0,
    nbc: 0, bc_a: i32(nc), bc_b: i32(nc), bc_n: u8(nc), bc_c0: i32(nc), bc_c1: i32(nc), bc_ax: u8(nc), bc_around: i32(nc),
    bc_hash: new Float64Array(nc), bc_order: i32(nc), bc_tmp: i32(nc), nok: 0,
  };
}

// The pairs of hubs, the tree and its loops, and the tree's neighbours (a hub's tree edges, at most TREE_DEG).
function make_net(nr) {
  const np = SIZE.PAIRS;
  const nh = SIZE.HUBS;
  return {
    heap: rheap_new(nr * 4 + nh), np: 0, pr_a: i32(np), pr_b: i32(np), pr_w: i32(np), pr_x: i32(np), pr_y: i32(np),
    pr_order: i32(np), pr_tmp: i32(np),
    pair_at: i32(nh * nh).fill(-1), ntree: 0, tree: i32(np), nrest: 0, rest: i32(np), up: i32(nh),
    t_deg: u8(nh), t_to: i32(nh * SIZE.TREE_DEG), t_w: i32(nh * SIZE.TREE_DEG), t_d: i32(nh), t_seen: u8(nh), t_stack: i32(nh),
    nlc: 0, lc_p: i32(np), lc_td: i32(np), lc_order: i32(np), lc_tmp: i32(np),
    nloops: 0, loops: i32(SIZE.LOOPS), per_slot: i32(nr), nblocked: 0, nprobed: 0,
  };
}

// The destinations (a code each; the feature as a kind and a number), the far shores, the spurs' ends and the stuck runs.
function make_dests() {
  const nd = SIZE.DESTS;
  return {
    nd: 0, d_kind: u8(nd), d_c: i32(nd), d_fk: u8(nd), d_fn: i32(nd), d_index: i32(nd), d_heart: u8(nd), d_foot: u8(nd), d_spot: u8(nd),
    d_along: u8(nd), d_branch: u8(nd),
    nfar: 0, far_c: i32(SIZE.FAR), far_body: i32(SIZE.FAR), far_dest: i32(SIZE.FAR),
    nends: 0, nforks: 0, nbe: 0, be_cells: i32(SIZE.RUNS),
    nstuck: 0, sk_from: i32(SIZE.STUCK), sk_to: i32(SIZE.STUCK), sk_len: i32(SIZE.STUCK), sk_why: u8(SIZE.STUCK),
  };
}

// The scratch of the spot being chosen: sp_* the land's spot at a cell, tsp_* the same as a destination would have it, hb_* the best
// hole spot so far, best_* the best spot along the trail so far, w_* the window of the stretch searched.
function make_scratch() {
  return {
    sp_sc: 0, sp_heart: 0, tsp_kind: 0, tsp_spot: 0, tsp_fk: 0, tsp_fn: 0, tsp_sc: 0, tsp_heart: 0, tsp_wb: -1, far_end: 0, far_n: 0,
    nplaces: 0, hole_d: 0, hb_has: 0, hb_c: 0, hb_key: 0, hb_heart: 0, hb_spot: 0,
    best_has: 0, best_c: 0, best_key: 0, best_kind: 0, best_spot: 0, best_fk: 0, best_fn: 0, best_heart: 0, best_n: 0,
    w_lo: 0, w_hi: 0, w_gap: 0, w_in: 0,
  };
}

// The counts the reference writes in `stats` (without its millisecond marks: the maker reads no clock).
function make_stats() {
  return {
    bridgesMoved: 0, bridges: 0, edgeRounds: 0, edgesBlocked: 0, probedNet: 0, holesFilled: 0, edgesProbed: 0, trailSpots: 0,
    trailSpotsTied: 0, trailGapsStuck: 0, hubs: 0, loops: 0, spurs: 0, stuck: 0, destBranches: 0, endsCut: 0, endsDropped: 0, endsLeft: 0,
  };
}

// The high-water marks of the lists whose count the final record does not keep (the checker prints them beside the sizes).
function make_marks() {
  return { hw_pairs: 0, hw_loops: 0, hw_hub_cands: 0, hw_runs: 0, hw_stuck: 0, hw_tree_deg: 0, hw_path: 0, hw_shore: 0 };
}

// The record for the grid and the input; every list is a fixed array with a count, and `over` counts what a list refused.
export function roads_make(I, probes) {
  const nr = I.rw * I.rh;
  return {
    seed: I.seed, rw: I.rw, rh: I.rh, nr, mw: I.mw, mh: I.mh, na: I.rw / I.mw, nb: I.rh / I.mh,
    walk: I.walk, ford: I.ford, land: I.land, level: I.level, comp: I.comp, e: I.e, stair: I.stair, coast: I.coast, F: I.F,
    probes, ns: noise_sub_seed(I.seed >>> 0, SEED_NAME, 0), over: 0, g: graph_make(nr), stats: make_stats(),
    ...make_marks(), ...make_cells(nr), ...make_lists(), ...make_hubs(), ...make_bridges(), ...make_net(nr), ...make_dests(),
    ...make_scratch(),
  };
}
