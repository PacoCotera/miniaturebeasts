// The realm's named features (reference gen7/features.mjs realmFeatures), read off the realm's arrays: falls and ravines, ranges
// and hills, passes,
// the cliff lines and escarpments, the list with its ids, the destinations and the springs at the cliff foot.
// J holds: RW, RH, level, land, coast, E, e0 (thousandths), acc, down, stair, walk, comp (arrays a cell; walk and comp may be
// null) and cuts, the record land_cuts made.
// Every list is a run in a shared array with a count; a list that would pass its size (features-k.mjs SIZE)
// is counted in F.over, never grown.
import { SIZE, FLOW_PATH_MAX, DROP_RAVINE, DROP_FALLS, DROP_SPILL } from './features-k.mjs';

const NEAR_MAX = 64; // the ranges within 3 cells of a pass: at most the 49 cells of the window
import { grid_make } from './features-grid.mjs';
import { water_make, water_run } from './features-water.mjs';
import { land_ranges } from './features-ranges.mjs';
import { land_lines } from './features-lines.mjs';
import { build_list } from './features-list.mjs';
import { land_dests } from './features-dest.mjs';

function make_ranges(nr) {
  return {
    inr: new Uint8Array(nr), rid: new Int32Array(nr), nranges: 0, nrcells: 0, ncrest: 0,
    rg_start: new Int32Array(SIZE.RANGES), rg_count: new Int32Array(SIZE.RANGES), rg_cells: new Int32Array(nr),
    rg_crest_start: new Int32Array(SIZE.RANGES), rg_crest_count: new Int32Array(SIZE.RANGES), rg_crest: new Int32Array(SIZE.CREST),
    rg_box: new Int32Array(SIZE.RANGES * 4), rg_span: new Int32Array(SIZE.RANGES),
    rg_pass_start: new Int32Array(SIZE.RANGES), rg_pass_count: new Int32Array(SIZE.RANGES), rg_passes: new Int32Array(SIZE.PASS_RANGES),
    nb8: Int8Array.from([0, -1, 1, -1, 1, 0, 1, 1, 0, 1, -1, 1, -1, 0, -1, -1]), sides: new Int32Array(4), pos: new Int32Array(nr).fill(-1),
    fp_a: new Int32Array(FLOW_PATH_MAX), fp_b: new Int32Array(FLOW_PATH_MAX), pk_divide: 0, pk_valleys: 0, near: new Int32Array(NEAR_MAX),
    ncand: 0, pc_c: new Int32Array(SIZE.PASS_CANDS), pc_e: new Int32Array(SIZE.PASS_CANDS), pc_divide: new Uint8Array(SIZE.PASS_CANDS),
    pc_valleys: new Uint8Array(SIZE.PASS_CANDS), pc_order: new Int32Array(SIZE.PASS_CANDS), pc_tmp: new Int32Array(SIZE.PASS_CANDS),
    npasses: 0, npr: 0, ps_c: new Int32Array(SIZE.PASSES), ps_rstart: new Int32Array(SIZE.PASSES), ps_rcount: new Int32Array(SIZE.PASSES),
    ps_ranges: new Int32Array(SIZE.PASS_RANGES),
  };
}

function make_lines(nr, nc) {
  return {
    nedges: 0, e_kind: new Uint8Array(SIZE.EDGES), e_a: new Int32Array(SIZE.EDGES), e_b: new Int32Array(SIZE.EDGES),
    e_cell: new Int32Array(SIZE.EDGES),
    at_n: new Uint8Array(nc), at_e: new Int32Array(nc * 4), used: new Uint8Array(SIZE.EDGES),
    nloops: 0, nlseq: 0, lp_start: new Int32Array(SIZE.LOOPS), lp_count: new Int32Array(SIZE.LOOPS), lseq: new Int32Array(SIZE.EDGES),
    nesc: 0, nesedges: 0, nesfaces: 0, nesstairs: 0, nesfalls: 0, es_edges: new Int32Array(SIZE.ESC_EDGES),
    es_edge_start: new Int32Array(SIZE.ESCARPMENTS), es_edge_count: new Int32Array(SIZE.ESCARPMENTS),
    es_south: new Int32Array(SIZE.ESCARPMENTS),
    es_face_start: new Int32Array(SIZE.ESCARPMENTS), es_faces: new Int32Array(SIZE.ESC_FACES), face_esc: new Int32Array(nr),
    es_stair_start: new Int32Array(SIZE.ESCARPMENTS), es_stair_count: new Int32Array(SIZE.ESCARPMENTS),
    es_stairs: new Int32Array(SIZE.ESC_STAIRS),
    es_fall_start: new Int32Array(SIZE.ESCARPMENTS), es_fall_count: new Int32Array(SIZE.ESCARPMENTS),
    es_falls: new Int32Array(SIZE.ESC_FALLS),
    nstair: 0, stair_cells: new Int32Array(SIZE.STAIRS),
  };
}

function make_dests() {
  return {
    nlist: 0, nlcells: 0, fbase: new Int32Array(10), pair: new Int32Array(2),
    ls_kind: new Uint8Array(SIZE.FEATURES), ls_n: new Int32Array(SIZE.FEATURES), ls_start: new Int32Array(SIZE.FEATURES),
    ls_count: new Int32Array(SIZE.FEATURES), ls_cells: new Int32Array(SIZE.FEATURE_CELLS),
    nraw: 0, rd_kind: new Uint8Array(SIZE.DESTS), rd_c: new Int32Array(SIZE.DESTS), rd_feat: new Int32Array(SIZE.DESTS),
    rd_index: new Int32Array(SIZE.DESTS), rd_heart: new Uint8Array(SIZE.DESTS), rd_order: new Int32Array(SIZE.DESTS),
    rd_tmp: new Int32Array(SIZE.DESTS),
    ndest: 0, ds_kind: new Uint8Array(SIZE.DESTS), ds_c: new Int32Array(SIZE.DESTS), ds_feat: new Int32Array(SIZE.DESTS),
    ds_index: new Int32Array(SIZE.DESTS), ds_heart: new Uint8Array(SIZE.DESTS), ds_foot: new Uint8Array(SIZE.DESTS),
    perm: new Int32Array(SIZE.DESTS),
    nemerge: 0, emerge: new Int32Array(SIZE.EMERGE), feet: new Int32Array(SIZE.ESC_FACES), run0: 0, run1: 0,
  };
}

// The record the features are made in, for a grid of g.rw x g.rh cells. Reusable: land_features starts it again.
export function features_make(g) {
  const nr = g.nr;
  return {
    g, over: 0, level: new Uint8Array(nr), land: null, w: water_make(g),
    nfalls: 0, fall_stream: new Int32Array(SIZE.FALLS), fall_lip: new Int32Array(SIZE.FALLS), fall_foot: new Int32Array(SIZE.FALLS),
    nravines: 0, rv_stream: new Int32Array(SIZE.RAVINES), rv_cut: new Int32Array(SIZE.RAVINES), ravhead: new Uint8Array(nr),
    stats: {
      uphillRestarts: 0, ravinesRefused: 0, ravinesShortened: 0, gapsRefused: 0, cutsRefusedStrand: 0, passCands: 0, passCandsDivide: 0,
      passCandsValley2: 0, ravinesNotRead: 0, destDropped: 0, springsAtFoot: 0, springsAtFootRefused: 0,
    },
    ...make_ranges(nr), ...make_lines(nr, (g.rw + 1) * (g.rh + 1)), ...make_dests(),
  };
}

function features_reset(F, J) {
  F.over = 0;
  F.level.set(J.level);
  F.land = J.land;
  F.nfalls = 0;
  F.nravines = 0;
  F.nranges = 0;
  F.nrcells = 0;
  F.ncrest = 0;
  F.ncand = 0;
  F.npasses = 0;
  F.npr = 0;
  F.ravhead.fill(0);
}

// Where a stream leaves the raised land: it comes out at its first low cell (seen counts the cells hidden before it);
// a south face makes a falls.
function drop_of(F, s) {
  const w = F.w;
  const st = w.st_start[s];
  let low = -1;
  for (let i = 0; i < w.st_count[s] && low < 0; i++) if (!F.level[w.st_cells[st + i]]) low = i;
  w.st_seen[s] = low < 0 ? w.st_count[s] : low;
  if (low <= 0) return;
  const a = w.st_cells[st + low - 1];
  const b = w.st_cells[st + low];
  if (F.ravhead[b]) w.st_drop[s] = DROP_RAVINE;
  else if (b === a + F.g.rw) {
    w.st_drop[s] = DROP_FALLS;
    add_fall(F, s, a, b);
  } else w.st_drop[s] = DROP_SPILL;
}

function add_fall(F, s, lip, foot) {
  const i = F.nfalls;
  if (i >= SIZE.FALLS) {
    F.over++;
    return;
  }
  F.fall_stream[i] = s;
  F.fall_lip[i] = lip;
  F.fall_foot[i] = foot;
  F.nfalls++;
}

// The realm's ravines that sit on a stream (a ravine whose head is on no stream is not a feature).
function find_ravines(F, cuts) {
  for (let r = 0; r < cuts.nrav; r++) F.ravhead[cuts.rav_head[r]] = 1;
  for (let s = 0; s < F.w.nstreams; s++) drop_of(F, s);
  for (let r = 0; r < cuts.nrav; r++) {
    const s = F.w.sid[cuts.rav_head[r]];
    if (s < 0 || F.nravines >= SIZE.RAVINES) continue;
    F.rv_stream[F.nravines] = s;
    F.rv_cut[F.nravines++] = r;
  }
}

function copy_stats(F, cuts) {
  F.stats.uphillRestarts = F.w.uphill;
  F.stats.ravinesRefused = cuts.stats.ravinesRefused;
  F.stats.ravinesShortened = cuts.stats.ravinesShortened;
  F.stats.gapsRefused = cuts.stats.gapsRefused;
  F.stats.cutsRefusedStrand = cuts.stats.strandRefused;
}

// realmFeatures into the record F (made by features_make); cuts_run's record is J.cuts.
export function features_run(F, J) {
  const cuts = J.cuts;
  features_reset(F, J);
  water_run(F.w, J, F.level);
  find_ravines(F, cuts);
  copy_stats(F, cuts);
  land_ranges(F, J);
  land_lines(F, J);
  build_list(F, cuts);
  land_dests(F, J, cuts);
  F.over += F.w.over;
  return F;
}

// The realm's features, in a record made for its size.
export function land_features(J) {
  return features_run(features_make(grid_make(J.RW, J.RH)), J);
}
