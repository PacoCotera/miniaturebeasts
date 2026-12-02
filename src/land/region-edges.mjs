// The region's edges (gen7/region.mjs:103-136): a cliff where the levels differ, then stairs by a spanning tree over the level zones
// (Kruskal on hashed keys), a biome's extra
// stairs, and the list of the stairs. A way up exists only in a south-facing face: a stair sits on an edge between a cell and the one
// south of it, the higher to the north.
import { RW, RH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_sort } from './num.mjs';
import { level_zones } from './realm-level.mjs';
import { BIOME_FELLS, BIOME_TARNS, BIOME_DOWNS } from './biome.mjs';
import { EDGE_CLIFF, EDGE_RAMP, L_CLIFF } from './edge.mjs';
import { MW, MH, NC, NE, region_wc, CROSS_EAST, CROSS_SOUTH } from './region-k.mjs';
import { hash_tag_int } from './region-hash.mjs';

const EXTRA_BY_BIOME = new Int32Array(16);
EXTRA_BY_BIOME[BIOME_FELLS] = 110;
EXTRA_BY_BIOME[BIOME_DOWNS] = 80;
EXTRA_BY_BIOME[BIOME_TARNS] = 60;

// The edge i's cells: a, and b the east or south neighbour.
const cell_a = (i) => i >> 1;
const cell_b = (i) => (i & 1 ? (i >> 1) + MW : (i >> 1) + 1);

export function region_cliffs(G) {
  for (let c = 0; c < NC; c++) {
    const x = c % MW;
    const y = (c / MW) | 0;
    if (x < MW - 1 && G.level[c] !== G.level[c + 1]) G.edge[2 * c] = EDGE_CLIFF;
    if (y < MH - 1 && G.level[c] !== G.level[c + MW]) G.edge[2 * c + 1] = EDGE_CLIFF;
  }
}

// passableIn(Gp, c) && !island[c]: the cells the zones are made of.
function fill_pass(G) {
  for (let c = 0; c < NC; c++) {
    const l = G.land[c];
    G.w.pass[c] = (l !== L_WATER || G.ford[c] === 1) && l !== L_CLIFF && G.island[c] === 0 ? 1 : 0;
  }
}

function find(up, z) {
  let r = z;
  while (up[r] !== r) r = up[r];
  return r;
}

function roots(up, n) {
  let k = 0;
  for (let z = 0; z < n; z++) if (up[z] === z) k++;
  return k;
}

function join(up, ra, rb) {
  if (ra < rb) up[rb] = ra;
  else up[ra] = rb;
}

function cmp_cd(p, q, W) {
  return W.cd_key[p] - W.cd_key[q] || W.cd_i[p] - W.cd_i[q];
}

// hash(seed, 'gen7', 'ramp', n): the key of a candidate stair.
function ramp_key(seed, n) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'ramp'), n));
}

// The candidate edges: a cliff edge between two zone cells, with the key hash(seed, 'gen7', 'ramp', 2 * wc(a) + (i & 1)); sorted by the
// key, then the edge.
function stair_cands(G, ax, ay) {
  const W = G.w;
  let n = 0;
  for (let i = 0; i < NE; i++) {
    if (G.edge[i] !== EDGE_CLIFF) continue;
    if (W.pass[cell_a(i)] === 0 || W.pass[cell_b(i)] === 0) continue;
    W.cd_i[n] = i;
    W.cd_key[n] = ramp_key(G.seed, 2 * region_wc(ax, ay, cell_a(i)) + (i & 1));
    W.order[n] = n;
    n++;
  }
  num_sort(W.order, n, cmp_cd, W, W.tmp);
  W.ncand = n;
}

// A stair needs the lower cell not under open water south of it (the tile water reaches into the cell above): the cell-scale test.
function seat_ok(realm, ax, ay, i) {
  const w = region_wc(ax, ay, i >> 1) + 2 * RW;
  return w >= RW * RH || realm.land[w] !== L_WATER || realm.ford[w] === 1;
}

const south_up = (G, i) => (i & 1) === 1 && G.level[cell_a(i)] > G.level[cell_b(i)];

function tree_all(G) {
  const W = G.w;
  for (let z = 0; z < W.Z.n; z++) W.up_all[z] = z;
  for (let j = 0; j < W.ncand; j++) {
    const i = W.cd_i[W.order[j]];
    const ra = find(W.up_all, W.Z.id[cell_a(i)]);
    const rb = find(W.up_all, W.Z.id[cell_b(i)]);
    if (ra !== rb) join(W.up_all, ra, rb);
  }
}

function tree_stairs(G, realm, ax, ay) {
  const W = G.w;
  for (let z = 0; z < W.Z.n; z++) W.up[z] = z;
  for (let j = 0; j < W.ncand; j++) {
    const i = W.cd_i[W.order[j]];
    if (!south_up(G, i)) continue;
    const ra = find(W.up, W.Z.id[cell_a(i)]);
    const rb = find(W.up, W.Z.id[cell_b(i)]);
    if (ra === rb || !seat_ok(realm, ax, ay, i)) continue;
    join(W.up, ra, rb);
    G.edge[i] = EDGE_RAMP;
  }
}

// A gate needs a face without a stair, inside the inner box.
function gate_face(i) {
  const b = cell_b(i);
  const x = b % MW;
  const y = (b / MW) | 0;
  return x >= 2 && x <= MW - 3 && y >= 2 && y <= MH - 3;
}

function cmp_xramp(p, q, W) {
  return W.sort_key[p] - W.sort_key[q] || p - q;
}

// The extras: south-facing cliff edges still cliff, dry on both cells, ordered by hash(s0, 'xramp', i); W.order holds the edges i.
function extra_cands(G, s0) {
  const W = G.w;
  let n = 0;
  for (let j = 0; j < W.ncand; j++) {
    const i = W.cd_i[W.order[j]];
    if (!south_up(G, i) || G.edge[i] !== EDGE_CLIFF || G.land[cell_a(i)] === L_WATER || G.land[cell_b(i)] === L_WATER) continue;
    W.sort_key[i] = hash_tag_int(s0, 'xramp', i);
    W.cand[n++] = i;
  }
  num_sort(W.cand, n, cmp_xramp, W, W.tmp);
  return n;
}

// No stair on the same wall within two edges.
function stair_clear(G, i) {
  return (i - 2 < 0 || i - 2 >= NE || G.edge[i - 2] !== EDGE_RAMP) && (i + 2 < 0 || i + 2 >= NE || G.edge[i + 2] !== EDGE_RAMP);
}

function count_ramps(G) {
  let n = 0;
  for (let i = 0; i < NE; i++) if (G.edge[i] === EDGE_RAMP) n++;
  return n;
}

function count_gate_faces(W, n) {
  let free = 0;
  for (let j = 0; j < n; j++) if (gate_face(W.cand[j])) free++;
  return free;
}

// Takes the extra stair on edge i unless it is blocked (a stair beside it, no seat, or it would leave the gate under three faces):
// answers the gate faces left free, or -1 when the edge is skipped. The extra stairs never take the last two faces of the inner box.
function extra_take(G, realm, ax, ay, i, free) {
  if (!stair_clear(G, i) || !seat_ok(realm, ax, ay, i)) return -1;
  let left = free;
  if (gate_face(i)) {
    if (free <= 2) return -1;
    left--;
  }
  G.edge[i] = EDGE_RAMP;
  return left;
}

function region_extra_stairs(G, realm, ax, ay, s0) {
  const pct = EXTRA_BY_BIOME[G.biome];
  if (pct === 0) return;
  const want = ((count_ramps(G) * pct + 50) / 100) | 0;
  const n = extra_cands(G, s0);
  let free = count_gate_faces(G.w, n);
  let k = 0;
  for (let at = 0; k < want && at < n; at++) {
    const left = extra_take(G, realm, ax, ay, G.w.cand[at], free);
    if (left < 0) continue;
    free = left;
    k++;
  }
}

function region_cross(G) {
  G.ncross = 0;
  for (let i = 0; i < NE; i++) {
    if (G.edge[i] !== EDGE_RAMP) continue;
    G.cross_c[G.ncross] = i >> 1;
    G.cross_side[G.ncross++] = i & 1 ? CROSS_SOUTH : CROSS_EAST;
  }
}

// Everything of the edges: cliffs, the tree, the extras, the stairs list. Leaves the zones in G.w.Z and the trees in G.w.up and
// G.w.up_all for the stranded count.
export function region_edges(G, realm, ax, ay, s0) {
  region_cliffs(G);
  fill_pass(G);
  level_zones(G.w.Z, G.w.pass, G.level, MW, MH);
  stair_cands(G, ax, ay);
  tree_all(G);
  tree_stairs(G, realm, ax, ay);
  G.zones_joined = roots(G.w.up, G.w.Z.n) === roots(G.w.up_all, G.w.Z.n) ? 1 : 0;
  region_extra_stairs(G, realm, ax, ay, s0);
  region_cross(G);
}

export { find, roots };
