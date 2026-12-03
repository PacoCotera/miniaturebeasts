// The realm whole (gen7/region.mjs realm7(seed) with attachStairs, addFeatures and addRoads): the raw realm once; then rounds until
// every region passes its checks (a region that fails is
// drawn again with its try count raised; a region whose cells and one-cell ring did not change is kept); the coast and its taper; the
// realm's stairs; the features; the trails; the piece pass.
//   land_realm7_new(rule)   the record W of one realm: realm (the record of land_realm with the stairs, features and trails counted in
// n_stairs, n_features, n_dests, n_trails),
//                           regions (25 records of land_region_new, by slot), rounds, F (the features' record), R (the trails' record),
// the work of every step.
//                           rule is the land rule (baked/land-rules/land-rule.json): the edge probes read it.
//   land_realm7(seed, W)    makes the realm of a seed into W (W holds the answer of the last call). Not ported: the onStep callback;
// stats.msRoads and stats.msPieces (times).
import { MW, MH, RW, RH, ATLAS, SLOT_COUNT } from './realm-k.mjs';
import { land_realm_new, land_realm_from } from './realm.mjs';
import { land_raw } from './realm-raw.mjs';
import { land_features } from './features.mjs';
import { land_roads } from './roads.mjs';
import { LK_START } from './roads-k.mjs';
import { list_begin, list_push, list_end } from './roads-lists.mjs';
import { graph_build } from './roads-graph.mjs';
import { land_region } from './region.mjs';
import { land_region_new } from './region-rec.mjs';
import { coast_lay, coast_regions } from './region-coast.mjs';
import { inputs_new, stairs_attach, feature_input, road_input, probes_make, bridge_rivers } from './region-input.mjs';
import { pieces_new, pieces_run } from './region-pieces.mjs';

export const ROUNDS = 64;
const BRIDGES_CAP = 16;
export const WHOLE_OK = 0;
export const WHOLE_ERR_STAIRS = 1;
export const WHOLE_ERR_FEATURES = 2;
export const WHOLE_ERR_ROADS = 3;

export function land_realm7_new(rule) {
  const regions = [];
  for (let s = 0; s < SLOT_COUNT; s++) regions.push(land_region_new());
  const NRN = RW * RH;
  return {
    realm: land_realm_new(), regions, sc: [land_region_new(), land_region_new()], rounds: 0, tries: new Uint8Array(SLOT_COUNT),
    prev: { valid: false, tries: new Uint8Array(SLOT_COUNT), land: new Uint8Array(NRN), level: new Uint8Array(NRN),
    ford: new Uint8Array(NRN), wkind: new Uint8Array(NRN) },
    err: WHOLE_OK, X: inputs_new(rule), P: pieces_new(), F: null, R: null, br_river: new Int32Array(BRIDGES_CAP), start_branches: 0,
  };
}

// A region whose cells and one-cell ring are as last round, with the same attempt, is the same region: it is kept, not made again.
function same_region(W, s, ax, ay) {
  const a = W.prev;
  const b = W.realm;
  if (!a.valid || a.tries[s] !== W.tries[s]) return false;
  const y1 = Math.min(RH, ay * MH + MH + 1);
  const x1 = Math.min(RW, ax * MW + MW + 1);
  for (let y = Math.max(0, ay * MH - 1); y < y1; y++) {
    for (let x = Math.max(0, ax * MW - 1); x < x1; x++) {
      const c = y * RW + x;
      if (a.land[c] !== b.land[c] || a.level[c] !== b.level[c] || a.ford[c] !== b.ford[c] || a.wkind[c] !== b.wkind[c]) return false;
    }
  }
  return true;
}

function save_prev(W) {
  const a = W.prev;
  a.land.set(W.realm.land);
  a.level.set(W.realm.level);
  a.ford.set(W.realm.ford);
  a.wkind.set(W.realm.wkind);
  a.tries.set(W.realm.tries);
  a.valid = true;
}

// The rounds: every region made (or kept), then those that failed get their try count raised. Answers the count of rounds.
function make_rounds(W, seed) {
  const realm = W.realm;
  W.tries.fill(0);
  W.prev.valid = false;
  let round = 0;
  for (; round < ROUNDS; round++) {
    realm.coast_on = 0;
    land_realm_from(realm, seed, W.tries);
    for (let s = 0; s < SLOT_COUNT; s++) {
      const ax = s % ATLAS;
      const ay = (s / ATLAS) | 0;
      if (!same_region(W, s, ax, ay)) land_region(realm, ax, ay, 0, W.regions[s]);
    }
    save_prev(W);
    let bad = 0;
    for (let s = 0; s < SLOT_COUNT; s++) {
      if (W.regions[s].nfails === 0) continue;
      bad++;
      W.tries[s]++;
    }
    if (bad === 0) {
      round++;
      break;
    }
  }
  return round;
}

// The start branches the piece pass found are trails of their own: lists of the kind 'start', then the graph, the ends and the forks
// again.
function lay_branches(W) {
  const R = W.R;
  const P = W.P;
  for (let i = 0; i < P.nex; i++) {
    list_begin(R);
    for (let j = 0; j < P.ex_count[i]; j++) list_push(R, P.ex_cells[P.ex_start[i] + j]);
    list_end(R, LK_START);
  }
  if (P.nex === 0) return;
  const g = graph_build(R.g, RW, R.nlists, R.ls_start, R.ls_count, R.ls_cells);
  R.nends = 0;
  R.nforks = 0;
  for (let i = 0; i < g.nkeys; i++) if (g.deg[g.keys[i]] === 1) R.ends[R.nends++] = g.keys[i];
  for (let i = 0; i < g.nkeys; i++) if (g.deg[g.keys[i]] >= 3) R.forks[R.nforks++] = g.keys[i];
  R.over += g.over;
  W.start_branches = P.nex;
}

// The realm's features, then the trails laid on the realm, then every region draws its pieces by the trail.
function make_trails(W) {
  const realm = W.realm;
  const J = feature_input(W.X, realm, W.regions);
  W.F = land_features(J);
  const I = road_input(W.X, realm, W.regions, W.F);
  W.R = land_roads(I, probes_make(W.X, realm));
  bridge_rivers(W.R, W.F, W.br_river);
  pieces_run(W.P, W.regions, I, W.R, W.F);
  W.start_branches = 0;
  lay_branches(W);
  realm.n_stairs = W.X.nstairs;
  realm.n_features = W.F.nlist + W.R.nbridges;
  realm.n_dests = W.R.nd;
  realm.n_trails = W.R.nlists;
}

// The stairs of the regions that stayed, then the features, the trails and the piece pass: everything after the coast. W.realm and
// W.regions are as the coast left them.
// W.err is WHOLE_OK, or the first cap the maker's fixed tables could not hold: the realm is then not whole and the caller makes none of
// it (a code, never a throw).
export function land_realm7_trails(seed, W) {
  W.err = WHOLE_OK;
  stairs_attach(W.X, W.regions, seed);
  if (W.X.over > 0) {
    W.err = WHOLE_ERR_STAIRS;
    return W;
  }
  make_trails(W);
  W.err = trails_refused(W);
  return W;
}

// The first fixed table the features or the trails passed, as a code. Each counts what it refused and dropped, never grown.
export function trails_refused(W) {
  if (W.F.over > 0) return WHOLE_ERR_FEATURES;
  if (W.R.over > 0 || W.R.heap.refused > 0) return WHOLE_ERR_ROADS;
  return WHOLE_OK;
}

export function land_realm7(seed, W) {
  land_raw(W.realm.raw, seed);
  W.rounds = make_rounds(W, seed);
  coast_lay(W.realm);
  coast_regions(W.realm, W.regions, W.sc);
  return land_realm7_trails(seed, W);
}
