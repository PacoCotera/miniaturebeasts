// The port's records of rewrite-land-region-1 put in the reference's shape (the words of the codes are written only here and by the
// baker): a region (the 30 keys of regionAt's G) and the realm
// of realm7(seed) with its stairs, features, destinations, feature stats and trails. Sets become arrays in the order they were filled.
import { MW, MH, RW, RH, ATLAS, SLOT_COUNT } from '../../src/land/realm-k.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { FAIL_WORDS, BK_WORDS, CROSS_SOUTH } from '../../src/land/region-k.mjs';
import { KIND_WORDS, ID_WORDS, MOUTH_WORDS, MOUTH_STREAM, MOUTH_END, DROP_WORDS, AXIS_WORDS, FK_STREAM, FK_FALLS, FK_RAVINE, FK_GAP,
  FK_RANGE, FK_PASS, KIND_POND } from '../../src/land/features-k.mjs';
import { ROAD_DEST_WORDS, ROAD_HEART_WORDS, ROAD_ID_WORDS, SPOT_WORDS, LK_WORDS, WHY_WORDS, FK_LAND, FK_MARSH, FK_SEA, DK_FAR,
  HEART_LANDMARK } from '../../src/land/roads-k.mjs';

const run_of = (arr, start, count) => Array.from(arr.subarray(start, start + count));
const part = (arr, count) => Array.from(arr.subarray(0, count));
const SIDE_WORDS = ['up', 'right', 'down', 'left'];

function view_border(region) {
  const border = {};
  for (let k = 0; k < 4; k++) {
    const length = k % 2 === 0 ? MW : MH;
    const out = [];
    for (let i = 0; i < length; i++) {
      const j = k * 20 + i;
      const other = region.bd_has[j] ? [region.bd_oland[j], region.bd_olevel[j], region.bd_oford[j]] : null;
      out.push({ own: [region.bd_land[j], region.bd_level[j], region.bd_ford[j]], other, kind: BK_WORDS[region.bd_kind[j]] });
    }
    border[SIDE_WORDS[k]] = out;
  }
  return border;
}

export function view_region(region) {
  const cross = [];
  for (let i = 0; i < region.ncross; i++) cross.push({ c: region.cross_c[i], side: region.cross_side[i] === CROSS_SOUTH ? 's' : 'e', kind
    : 'ramp' });
  return {
    seed: region.seed, slot: [region.ax, region.ay], biome: BIOME_WORDS[region.biome], gen: 7, attempt: region.attempt, land: region.land,
      ford: region.ford, island: region.island, level: region.level, edge: region.edge, cross,
    comp: region.comp, gate: region.gate, mouth: region.mouth, deep: region.deep, swim: region.swim, swimDir: region.swim_dir < 0
      ? null : SIDE_WORDS[region.swim_dir], spawns: part(region.spawns, region.nsp), glow: part(region.glow, region.nglow),
    startSites: part(region.start_sites, region.nss), wk: region.wk, wbody: region.wbody,
      beacons: { seed: region.seed, set: part(region.bc_list, region.nbc) },
      depots: { seed: region.seed, set: part(region.dp_list, region.ndp) }, coast: region.coast,
    border: view_border(region), stranded: region.stranded, zonesJoined: region.zones_joined === 1,
      fails: part(region.fails, region.nfails).map((word) => FAIL_WORDS[word]), lost: region.lost,
  };
}

// ---- the cuts and the features ----

export function view_cuts(cw) {
  const ravines = [];
  for (let i = 0; i < cw.nrav; i++) ravines.push({ cells: run_of(cw.rav_cells, cw.rav_start[i], cw.rav_count[i]), head: cw.rav_head[i],
    mouth: cw.rav_mouth[i], flow: cw.rav_flow[i] });
  const gaps = [];
  for (let i = 0; i < cw.ngap; i++) gaps.push({ cells: run_of(cw.gap_cells, cw.gap_start[i], cw.gap_count[i]), mid: cw.gap_mid[i],
    axis: AXIS_WORDS[cw.gap_axis[i]] });
  return { level: cw.level, ravines, gaps, stats: { ...cw.stats } };
}

// The realm's cuts once the features were made: the reference's realmFeatures names each through-ravine on the cut's own object
// (gap.id); a ravine of the features is a copy of its own.
function view_realm_cuts(cw) {
  const view = view_cuts(cw);
  view.gaps.forEach((gap, i) => { gap.id = 'gap-' + i; });
  return view;
}

const id_of = (kind, number) => ID_WORDS[kind] + '-' + number;

function view_mouth(water, stream) {
  const kind = water.st_mouth_kind[stream];
  if (kind === MOUTH_END) return { kind: MOUTH_WORDS[kind], c: -1 };
  const ref = kind === MOUTH_STREAM ? { stream: water.st_mouth_ref[stream] } : { body: water.st_mouth_ref[stream] };
  return { kind: MOUTH_WORDS[kind], c: water.st_mouth_c[stream], ...ref };
}

function view_links(features, cuts, kind, index) {
  const water = features.w;
  if (kind <= KIND_POND) return { fords: run_of(water.ford_cells, water.ford_start[index], water.ford_count[index]) };
  if (kind === FK_STREAM) return { mouth: view_mouth(water, index), drop: DROP_WORDS[water.st_drop[index]], seen: water.st_seen[index] };
  if (kind === FK_FALLS) return { stream: id_of(FK_STREAM, features.fall_stream[index]), lip: features.fall_lip[index], foot
    : features.fall_foot[index] };
  if (kind === FK_RAVINE) return { stream: id_of(FK_STREAM, features.rv_stream[index]), head: cuts.rav_head[features.rv_cut[index]],
    mouth: cuts.rav_mouth[features.rv_cut[index]], cut: 1 };
  if (kind === FK_GAP) return { mid: cuts.gap_mid[index], axis: AXIS_WORDS[cuts.gap_axis[index]], cut: 1 };
  if (kind === FK_RANGE) {
    const passes = run_of(features.rg_passes, features.rg_pass_start[index], features.rg_pass_count[index]).map((pass) => id_of(FK_PASS,
      pass));
    return { area: features.rg_count[index], box: Array.from(features.rg_box.subarray(index * 4, index * 4 + 4)), passes };
  }
  if (kind === FK_PASS) return { ranges: run_of(features.ps_ranges, features.ps_rstart[index],
    features.ps_rcount[index]).map((range) => id_of(FK_RANGE, range)) };
  return { south: features.es_south[index],
    stairs: run_of(features.es_stairs, features.es_stair_start[index], features.es_stair_count[index]),
    falls: run_of(features.es_falls, features.es_fall_start[index], features.es_fall_count[index]) };
}

// The realm's features: the features' list, then a bridge each (its river the water body of its first cell).
function view_features(world) {
  const { F: features, R: roads } = world;
  const out = [];
  for (let i = 0; i < features.nlist; i++) {
    const kind = features.ls_kind[i];
    const number = features.ls_n[i];
    out.push({ id: id_of(kind, number), kind: KIND_WORDS[kind],
      cells: run_of(features.ls_cells, features.ls_start[i], features.ls_count[i]),
      links: view_links(features, world.realm.cuts, kind, number) });
  }
  for (let bridge = 0; bridge < roads.nbridges; bridge++) {
    const body = world.br_river[bridge];
    const river = body >= 0 ? KIND_WORDS[features.w.body_kind[body]] + '-' + body : null;
    out.push({ id: 'bridge-' + bridge, kind: 'bridge',
      cells: Array.from(roads.br_cells.subarray(bridge * 2, bridge * 2 + roads.br_n[bridge])),
      links: { ends: [roads.br_a[bridge], roads.br_b[bridge]], axis: roads.br_axis[bridge] === 1 ? 'x' : 'y', river,
      around: roads.br_around[bridge] } });
  }
  return out;
}

// ---- the trails ----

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

function view_bridge(world, bridge) {
  const { R: roads, F: features } = world;
  const body = world.br_river[bridge];
  const view = { id: 'bridge-' + bridge, cells: Array.from(roads.br_cells.subarray(bridge * 2, bridge * 2 + roads.br_n[bridge])),
    ends: [roads.br_a[bridge], roads.br_b[bridge]], axis: roads.br_axis[bridge], mid: roads.br_cells[bridge * 2],
    around: roads.br_around[bridge], body: -1 };
  view.river = body >= 0 ? KIND_WORDS[features.w.body_kind[body]] + '-' + body : null;
  return view;
}

function view_roads(world) {
  const roads = world.R;
  const lists = [];
  const kinds = [];
  for (let i = 0; i < roads.nlists; i++) {
    lists.push(run_of(roads.ls_cells, roads.ls_start[i], roads.ls_count[i]));
    kinds.push(LK_WORDS[roads.ls_kind[i]]);
  }
  const stuck = [];
  for (let i = 0; i < roads.nstuck; i++) stuck.push({ from: roads.sk_from[i], to: roads.sk_to[i], len: roads.sk_len[i], why
    : WHY_WORDS[roads.sk_why[i]] });
  const bridges = [];
  for (let bridge = 0; bridge < roads.nbridges; bridge++) bridges.push(view_bridge(world, bridge));
  const stats = { ...roads.stats };
  if (stats.bridgesMoved === 0) delete stats.bridgesMoved;
  const view = { lists, kinds, on: roads.g.on, ends: part(roads.ends, roads.nends), forks: part(roads.forks, roads.nforks),
    hubs: part(roads.h_c, roads.nh), loops: roads.nloops, bridges, stuck, stats };
  if (world.start_branches > 0) view.startBranches = world.start_branches;
  return view;
}

// The realm of realm7(seed) in the reference's shape: every key but the times.
export function view_realm(world) {
  const realm = world.realm;
  const dests = [];
  for (let i = 0; i < world.R.nd; i++) dests.push(view_dest(world.R, i));
  const stairs = [];
  for (let i = 0; i < world.X.nstairs; i++) stairs.push({ X: world.X.stairs[i].X, Y: world.X.stairs[i].Y, port: world.X.stairs[i].port });
  return {
    seed: realm.seed, tries: realm.tries, slotBiome: Array.from(realm.slot_biome, (word) => BIOME_WORDS[word]), land: realm.land,
      wkind: realm.wkind, ford: realm.ford, level: realm.level,
    cuts: view_realm_cuts(realm.cuts), coast: realm.coast, stairs, features: view_features(world), destinations: dests,
      featureStats: { ...world.F.stats }, roads: view_roads(world),
  };
}

export const REALM_DOUBLES = ['E', 'worn', 'line', 'M', 'T', 'F', 'K', 'acc', 'e0'];
export { RW, RH, ATLAS, SLOT_COUNT };
