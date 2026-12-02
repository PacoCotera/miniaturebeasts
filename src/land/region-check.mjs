// The region's border, its stranded cells and its checks (gen7/region.mjs:211-229, 304-329): today's g2Check on the region's cells plus
// the walkable-cells floor.
import { RW, MW, MH, ATLAS } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { level_saddle } from './realm-level.mjs';
import { SIDE_DX, SIDE_DY, G2_MIN_COMP_PCT, G2_MIN_SHARE_PCT, cell_dist } from './edge.mjs';
import {
  NC, BORDER_LEN, SPAWNS_WANT, DEPOTS_WANT, STRANDED_MAX_PCT, WALK_MIN, BK_MAPEND, BK_CLIFF, BK_OPEN, region_wc,
  FAIL_STEP, FAIL_RING, FAIL_SADDLE, FAIL_CORNER, FAIL_GATE, FAIL_SPAWNS, FAIL_COMP, FAIL_COMP_SHARE,
  FAIL_WALK, FAIL_SHARE, FAIL_RAMPS, FAIL_WAYS,
} from './region-k.mjs';
import { region_fail } from './region-rec.mjs';
import { find } from './region-edges.mjs';

// The cell of side k (up, right, down, left) at position i along it: a fixed column or row, or i.
const BORDER_X = Int8Array.of(-1, MW - 1, -1, 0);
const BORDER_Y = Int8Array.of(0, -1, MH - 1, -1);
const BORDER_N = Int8Array.of(MW, MH, MW, MH);

function border_cell(k, i) {
  return (BORDER_Y[k] >= 0 ? BORDER_Y[k] : i) * MW + (BORDER_X[k] >= 0 ? BORDER_X[k] : i);
}

// One entry of the shared border: this region's cell, the neighbour region's cell and the kind of the edge between.
function border_entry(G, realm, ax, ay, k, i) {
  const c = border_cell(k, i);
  const j = k * BORDER_LEN + i;
  G.bd_land[j] = G.land[c];
  G.bd_level[j] = G.level[c];
  G.bd_ford[j] = G.ford[c];
  const nx = ax + SIDE_DX[k];
  const ny = ay + SIDE_DY[k];
  const has = nx >= 0 && ny >= 0 && nx < ATLAS && ny < ATLAS;
  G.bd_has[j] = has ? 1 : 0;
  G.bd_kind[j] = BK_MAPEND;
  if (!has) return;
  const w = region_wc(ax, ay, c) + SIDE_DY[k] * RW + SIDE_DX[k];
  G.bd_oland[j] = realm.land[w];
  G.bd_olevel[j] = realm.level[w];
  G.bd_oford[j] = realm.ford[w];
  G.bd_kind[j] = G.level[c] !== realm.level[w] ? BK_CLIFF : BK_OPEN;
}

// The shared borders: per side, per cell along it, this region's cell, the neighbour region's cell and the edge between (read from the
// realm).
export function region_border(G, realm, ax, ay) {
  for (let k = 0; k < 4; k++) for (let i = 0; i < BORDER_N[k]; i++) border_entry(G, realm, ax, ay, k, i);
}

// The size of each zone tree (by its root), then the top root of each full tree: what a root of another tree's size is lost.
function stranded_sizes(G) {
  const W = G.w;
  const Z = W.Z;
  W.size.fill(0, 0, Z.n);
  for (let z = 0; z < Z.n; z++) W.size[find(W.up, z)] += Z.count[z];
}

function stranded_tops(G) {
  const W = G.w;
  W.sort_aux.fill(-1);
  for (let r = 0; r < W.Z.n; r++) {
    if (W.size[r] === 0) continue;
    const k = find(W.up_all, r);
    const cur = W.sort_aux[k];
    if (cur < 0 || W.size[r] > W.size[cur] || (W.size[r] === W.size[cur] && r < cur)) W.sort_aux[k] = r;
  }
}

// The cells of the level zones that no stair with a way up reaches.
export function region_stranded(G) {
  const W = G.w;
  stranded_sizes(G);
  stranded_tops(G);
  let lost = 0;
  for (let r = 0; r < W.Z.n; r++) if (W.size[r] > 0 && W.sort_aux[find(W.up_all, r)] !== r) lost += W.size[r];
  G.stranded = lost;
}

const NB8_DX = Int8Array.of(0, 1, 1, 1, 0, -1, -1, -1);
const NB8_DY = Int8Array.of(-1, -1, 0, 1, 1, 1, 0, -1);

const on_region = (X, Y) => X >= 0 && Y >= 0 && X < MW && Y < MH;

// A neighbour more than one level apart (a step), and water whose neighbour is raised (a ring); the coast's water has none within twelve
// tiles.
function check_neighbours(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  const open_water = G.land[c] === L_WATER && G.coast[c] === 0;
  for (let k = 0; k < 8; k++) {
    const X = x + NB8_DX[k];
    const Y = y + NB8_DY[k];
    if (!on_region(X, Y)) continue;
    const n = Y * MW + X;
    if (Math.abs(G.level[c] - G.level[n]) > 1) region_fail(G, FAIL_STEP);
    if (open_water && G.level[n] !== 0) region_fail(G, FAIL_RING);
  }
}

function check_cell(G, c) {
  check_neighbours(G, c);
  if (G.land[c] === L_WATER && G.level[c] !== 0) region_fail(G, FAIL_RING);
  if (c % MW < MW - 1 && ((c / MW) | 0) < MH - 1 && level_saddle(G.level, c, MW)) region_fail(G, FAIL_SADDLE);
}

// The rank bits of the four cells around the corner (X, Y): the coast's water ranks as the low ground it stands on.
function corner_ranks(G, X, Y) {
  let ranks = 0;
  for (let dy = -1; dy <= 0; dy++) {
    for (let dx = -1; dx <= 0; dx++) {
      if (!on_region(X + dx, Y + dy)) continue;
      const c = (Y + dy) * MW + X + dx;
      ranks |= 1 << (G.land[c] === L_WATER && G.coast[c] === 0 ? 0 : 1 + G.level[c]);
    }
  }
  return ranks;
}

// A corner of four cells holds more than two of the ranks.
function check_corners(G) {
  for (let Y = 0; Y <= MH; Y++) {
    for (let X = 0; X <= MW; X++) {
      const r = corner_ranks(G, X, Y);
      if ((r & 1) + ((r >> 1) & 1) + ((r >> 2) & 1) + ((r >> 3) & 1) > 2) region_fail(G, FAIL_CORNER);
    }
  }
}

function in_comp(G, c) {
  return c >= 0 && G.comp[c] === 1;
}

function all_in_comp(G, list, n) {
  for (let i = 0; i < n; i++) if (!in_comp(G, list[i])) return false;
  return true;
}

function pieces_in_comp(G) {
  if (!in_comp(G, G.deep) || (G.swim >= 0 && !in_comp(G, G.swim))) return false;
  if (!all_in_comp(G, G.spawns, G.nsp) || !all_in_comp(G, G.glow, G.nglow) || !all_in_comp(G, G.bc_list, G.nbc)) return false;
  return G.ndp === DEPOTS_WANT && all_in_comp(G, G.dp_list, G.ndp);
}

function check_pieces(G) {
  if (!(G.gate >= 0)) region_fail(G, FAIL_GATE);
  const near = G.nsp === SPAWNS_WANT && G.gate >= 0 && cell_dist(G.spawns[0], G.gate) >= 2 && cell_dist(G.spawns[0], G.gate) <= 4;
  if (!near) region_fail(G, FAIL_SPAWNS);
  if (!pieces_in_comp(G)) region_fail(G, FAIL_COMP);
}

// The counts of dry land, and the dry cells of each level in per; the coast took the border ring: those cells count as
// the land they were, so
// a region on the rim is held to the same bar as one off it.
function count_dry(G, per) {
  let dry = 0;
  let dry_comp = 0;
  let walk = 0;
  let lost = 0;
  for (let c = 0; c < NC; c++) {
    walk += G.comp[c];
    lost += G.coast[c];
    if (G.land[c] === L_WATER || G.island[c] === 1) continue;
    dry++;
    dry_comp += G.comp[c];
    per[G.level[c]]++;
  }
  per[0] += lost;
  G.lost = lost;
  return { dry: dry + lost, dry_comp: dry_comp + lost, walk: walk + lost };
}

// The shares of dry land, with the coast's ring counted as the land it was (G.lost).
function check_shares(G) {
  const per = [0, 0, 0, 0];
  const n = count_dry(G, per);
  if (n.dry_comp * 100 < G2_MIN_COMP_PCT * n.dry) region_fail(G, FAIL_COMP_SHARE);
  if (n.walk < WALK_MIN) region_fail(G, FAIL_WALK);
  if (per[0] * 100 < G2_MIN_SHARE_PCT * n.dry || per[1] * 100 < G2_MIN_SHARE_PCT * n.dry) region_fail(G, FAIL_SHARE);
  if (G.ncross < 1) region_fail(G, FAIL_RAMPS);
  if (G.stranded * 100 > STRANDED_MAX_PCT * n.dry) region_fail(G, FAIL_WAYS);
}

export function region_check(G) {
  G.nfails = 0;
  G.fail_mask = 0;
  for (let c = 0; c < NC; c++) check_cell(G, c);
  check_corners(G);
  check_pieces(G);
  check_shares(G);
}
