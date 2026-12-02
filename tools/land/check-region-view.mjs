// The port's records of rewrite-land-region-1 put in the reference's shape (the words of the codes are written only here and by the
// baker): a region (the 30 keys of regionAt's G) and the realm
// of realm7(seed) with its stairs, features, destinations, feature stats and trails. Sets become arrays in the order they were filled.
import { MW, MH, RW, RH, ATLAS, SLOT_COUNT } from '../../src/land/realm-k.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { FAIL_WORDS, BK_WORDS, CROSS_SOUTH } from '../../src/land/region-k.mjs';
import { KIND_WORDS, ID_WORDS, MOUTH_WORDS, MOUTH_STREAM, MOUTH_END, DROP_WORDS, AXIS_WORDS, FK_STREAM, FK_FALLS, FK_RAVINE, FK_GAP, FK_RANGE, FK_PASS, KIND_POND } from '../../src/land/features-k.mjs';
import { ROAD_DEST_WORDS, ROAD_HEART_WORDS, ROAD_ID_WORDS, SPOT_WORDS, LK_WORDS, WHY_WORDS, FK_LAND, FK_MARSH, FK_SEA, DK_FAR, HEART_LANDMARK } from '../../src/land/roads-k.mjs';

const run_of = (arr, start, count) => Array.from(arr.subarray(start, start + count));
const part = (arr, n) => Array.from(arr.subarray(0, n));
const SIDE_WORDS = ['up', 'right', 'down', 'left'];

function view_border(G) {
  const border = {};
  for (let k = 0; k < 4; k++) {
    const n = k % 2 === 0 ? MW : MH;
    const out = [];
    for (let i = 0; i < n; i++) {
      const j = k * 20 + i;
      const other = G.bd_has[j] ? [G.bd_oland[j], G.bd_olevel[j], G.bd_oford[j]] : null;
      out.push({ own: [G.bd_land[j], G.bd_level[j], G.bd_ford[j]], other, kind: BK_WORDS[G.bd_kind[j]] });
    }
    border[SIDE_WORDS[k]] = out;
  }
  return border;
}

export function view_region(G) {
  const cross = [];
  for (let i = 0; i < G.ncross; i++) cross.push({ c: G.cross_c[i], side: G.cross_side[i] === CROSS_SOUTH ? 's' : 'e', kind: 'ramp' });
  return {
    seed: G.seed, slot: [G.ax, G.ay], biome: BIOME_WORDS[G.biome], gen: 7, attempt: G.attempt, land: G.land, ford: G.ford, island: G.island, level: G.level, edge: G.edge, cross,
    comp: G.comp, gate: G.gate, mouth: G.mouth, deep: G.deep, swim: G.swim, swimDir: G.swim_dir < 0 ? null : SIDE_WORDS[G.swim_dir], spawns: part(G.spawns, G.nsp), glow: part(G.glow, G.nglow),
    startSites: part(G.start_sites, G.nss), wk: G.wk, wbody: G.wbody, beacons: { seed: G.seed, set: part(G.bc_list, G.nbc) }, depots: { seed: G.seed, set: part(G.dp_list, G.ndp) }, coast: G.coast,
    border: view_border(G), stranded: G.stranded, zonesJoined: G.zones_joined === 1, fails: part(G.fails, G.nfails).map((f) => FAIL_WORDS[f]), lost: G.lost,
  };
}

// ---- the cuts and the features ----

export function view_cuts(cw) {
  const ravines = [];
  for (let i = 0; i < cw.nrav; i++) ravines.push({ cells: run_of(cw.rav_cells, cw.rav_start[i], cw.rav_count[i]), head: cw.rav_head[i], mouth: cw.rav_mouth[i], flow: cw.rav_flow[i] });
  const gaps = [];
  for (let i = 0; i < cw.ngap; i++) gaps.push({ cells: run_of(cw.gap_cells, cw.gap_start[i], cw.gap_count[i]), mid: cw.gap_mid[i], axis: AXIS_WORDS[cw.gap_axis[i]] });
  return { level: cw.level, ravines, gaps, stats: { ...cw.stats } };
}

// The realm's cuts once the features were made: the reference's realmFeatures names each through-ravine on the cut's own object
// (gap.id); a ravine of the features is a copy of its own.
function view_realm_cuts(cw) {
  const v = view_cuts(cw);
  v.gaps.forEach((g, i) => { g.id = 'gap-' + i; });
  return v;
}

const id_of = (kind, n) => ID_WORDS[kind] + '-' + n;

function view_mouth(w, s) {
  const kind = w.st_mouth_kind[s];
  if (kind === MOUTH_END) return { kind: MOUTH_WORDS[kind], c: -1 };
  const ref = kind === MOUTH_STREAM ? { stream: w.st_mouth_ref[s] } : { body: w.st_mouth_ref[s] };
  return { kind: MOUTH_WORDS[kind], c: w.st_mouth_c[s], ...ref };
}

function view_links(F, cuts, kind, n) {
  const w = F.w;
  if (kind <= KIND_POND) return { fords: run_of(w.ford_cells, w.ford_start[n], w.ford_count[n]) };
  if (kind === FK_STREAM) return { mouth: view_mouth(w, n), drop: DROP_WORDS[w.st_drop[n]], seen: w.st_seen[n] };
  if (kind === FK_FALLS) return { stream: id_of(FK_STREAM, F.fall_stream[n]), lip: F.fall_lip[n], foot: F.fall_foot[n] };
  if (kind === FK_RAVINE) return { stream: id_of(FK_STREAM, F.rv_stream[n]), head: cuts.rav_head[F.rv_cut[n]], mouth: cuts.rav_mouth[F.rv_cut[n]], cut: 1 };
  if (kind === FK_GAP) return { mid: cuts.gap_mid[n], axis: AXIS_WORDS[cuts.gap_axis[n]], cut: 1 };
  if (kind === FK_RANGE) {
    const passes = run_of(F.rg_passes, F.rg_pass_start[n], F.rg_pass_count[n]).map((p) => id_of(FK_PASS, p));
    return { area: F.rg_count[n], box: Array.from(F.rg_box.subarray(n * 4, n * 4 + 4)), passes };
  }
  if (kind === FK_PASS) return { ranges: run_of(F.ps_ranges, F.ps_rstart[n], F.ps_rcount[n]).map((r) => id_of(FK_RANGE, r)) };
  return { south: F.es_south[n], stairs: run_of(F.es_stairs, F.es_stair_start[n], F.es_stair_count[n]), falls: run_of(F.es_falls, F.es_fall_start[n], F.es_fall_count[n]) };
}

// The realm's features: the features' list, then a bridge each (its river the water body of its first cell).
function view_features(W) {
  const { F, R } = W;
  const out = [];
  for (let i = 0; i < F.nlist; i++) {
    const kind = F.ls_kind[i];
    const n = F.ls_n[i];
    out.push({ id: id_of(kind, n), kind: KIND_WORDS[kind], cells: run_of(F.ls_cells, F.ls_start[i], F.ls_count[i]), links: view_links(F, W.realm.cuts, kind, n) });
  }
  for (let b = 0; b < R.nbridges; b++) {
    const body = W.br_river[b];
    const river = body >= 0 ? KIND_WORDS[F.w.body_kind[body]] + '-' + body : null;
    out.push({ id: 'bridge-' + b, kind: 'bridge', cells: Array.from(R.br_cells.subarray(b * 2, b * 2 + R.br_n[b])), links: { ends: [R.br_a[b], R.br_b[b]], axis: R.br_axis[b] === 1 ? 'x' : 'y', river, around: R.br_around[b] } });
  }
  return out;
}

// ---- the trails ----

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

function view_bridge(W, b) {
  const { R, F } = W;
  const body = W.br_river[b];
  const o = { id: 'bridge-' + b, cells: Array.from(R.br_cells.subarray(b * 2, b * 2 + R.br_n[b])), ends: [R.br_a[b], R.br_b[b]], axis: R.br_axis[b], mid: R.br_cells[b * 2], around: R.br_around[b], body: -1 };
  o.river = body >= 0 ? KIND_WORDS[F.w.body_kind[body]] + '-' + body : null;
  return o;
}

function view_roads(W) {
  const R = W.R;
  const lists = [];
  const kinds = [];
  for (let i = 0; i < R.nlists; i++) {
    lists.push(run_of(R.ls_cells, R.ls_start[i], R.ls_count[i]));
    kinds.push(LK_WORDS[R.ls_kind[i]]);
  }
  const stuck = [];
  for (let i = 0; i < R.nstuck; i++) stuck.push({ from: R.sk_from[i], to: R.sk_to[i], len: R.sk_len[i], why: WHY_WORDS[R.sk_why[i]] });
  const bridges = [];
  for (let b = 0; b < R.nbridges; b++) bridges.push(view_bridge(W, b));
  const stats = { ...R.stats };
  if (stats.bridgesMoved === 0) delete stats.bridgesMoved;
  const o = { lists, kinds, on: R.g.on, ends: part(R.ends, R.nends), forks: part(R.forks, R.nforks), hubs: part(R.h_c, R.nh), loops: R.nloops, bridges, stuck, stats };
  if (W.start_branches > 0) o.startBranches = W.start_branches;
  return o;
}

// The realm of realm7(seed) in the reference's shape: every key but the times.
export function view_realm(W) {
  const realm = W.realm;
  const dests = [];
  for (let i = 0; i < W.R.nd; i++) dests.push(view_dest(W.R, i));
  const stairs = [];
  for (let i = 0; i < W.X.nstairs; i++) stairs.push({ X: W.X.stairs[i].X, Y: W.X.stairs[i].Y, port: W.X.stairs[i].port });
  return {
    seed: realm.seed, tries: realm.tries, slotBiome: Array.from(realm.slot_biome, (b) => BIOME_WORDS[b]), land: realm.land, wkind: realm.wkind, ford: realm.ford, level: realm.level,
    cuts: view_realm_cuts(realm.cuts), coast: realm.coast, stairs, features: view_features(W), destinations: dests, featureStats: { ...W.F.stats }, roads: view_roads(W),
  };
}

export const REALM_DOUBLES = ['E', 'worn', 'line', 'M', 'T', 'F', 'K', 'acc', 'e0'];
export { RW, RH, ATLAS, SLOT_COUNT };
