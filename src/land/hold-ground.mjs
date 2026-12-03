// The ground a cell's finds lie on, and where they may lie (reference gen7/hold.mjs:130-154, 365-380: mainGrounds and the pools).
//   ground_count(S)          the parts of open ground a way in leads to (the page floods from the same tiles), biggest first: their
//   count;
//                            a cell with no way in has all its parts. Into S.g_id (a part's number a tile), S.g_order (the numbers,
//                            biggest
//                            first: ties by the lower number), S.g_x, S.g_y (the tile a part's flood began at)
//   ground_pick(S, pick, F)  the part number `pick` (the last when it is past them) is the cell's main ground: its mask into S.main, and
//                            F.has_ground with F.ground_x, F.ground_y; S.tn, S.tx, S.ty the free tiles of it in reading order
//   ground_free(S, lx, ly)   1 when the tile is a free tile of the main ground
//   pools_make(S)            the five pools of finds (S.pools, by kind code of hold-k.mjs): each a tile of the main ground that suits
//   the kind, with
//                            its weight, in the order the reference adds them; S.bare the bare ones (tile and terrain)
//   pool_add, pool_remove_at_xy   the pools' two writes
// A tile is open when it is a tile of the cell's own, no prop or wall takes it, it walks and it is no lip.
import { num_sort } from './num.mjs';
import { CW, CH } from './levels-k.mjs';
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT } from './edge.mjs';
import { TV_SAND, TV_SCREE, TV_CLIFF } from './terrain-k.mjs';
import {
  FIND_FRUIT, FIND_DEW, FIND_STONE, FIND_POD, FIND_MATERIAL, FIND_KINDS, CELL_TILES, POOL_CAP, WET_TERRAIN, SOLID_TERRAIN, BARE_TERRAIN,
} from './hold-k.mjs';
import { cell_tt, cell_walks, cell_lip, cell_near, cell_near_terrain } from './hold-cell.mjs';

const FLOOD_X = Int8Array.of(1, -1, 0, 0);
const FLOOD_Y = Int8Array.of(0, 0, 1, -1);

export function ground_new() {
  return {
    g_id: new Int16Array(CELL_TILES), g_size: new Int32Array(CELL_TILES + 1), g_x: new Int32Array(CELL_TILES + 1),
    g_y: new Int32Array(CELL_TILES + 1), g_n: 0, g_order: new Int32Array(CELL_TILES + 1), g_tmp: new Int32Array(CELL_TILES + 1),
    g_ids: new Int32Array(CELL_TILES + 1), g_nids: 0, stack: new Int32Array(CELL_TILES),
    main: new Uint8Array(CELL_TILES), tn: 0, tx: new Int32Array(CELL_TILES), ty: new Int32Array(CELL_TILES),
  };
}

export function pools_new() {
  const pools = [];
  for (let k = 0; k < FIND_KINDS; k++) {
    pools.push({ n: 0, x: new Int32Array(POOL_CAP), y: new Int32Array(POOL_CAP), wt: new Float64Array(POOL_CAP) });
  }
  return pools;
}

export function bare_new() {
  return { n: 0, x: new Int32Array(CELL_TILES), y: new Int32Array(CELL_TILES), t: new Uint8Array(CELL_TILES) };
}

function tile_i(x, y) {
  return (y - 1) * CW + x - 1;
}

function open_at(S, x, y) {
  return x >= 1 && y >= 1 && x <= CW && y <= CH && S.occ[y * S.w + x] === 0 && cell_walks(S, x, y) === 1 && cell_lip(S, x, y) === 0;
}

// The part n of open ground grown from (sx, sy): depth first, with its size.
function flood(S, sx, sy) {
  const g = S.ground;
  const n = ++g.g_n;
  let top = 0;
  g.g_id[tile_i(sx, sy)] = n;
  g.g_size[n] = 0;
  g.g_x[n] = sx;
  g.g_y[n] = sy;
  g.stack[top++] = tile_i(sx, sy);
  while (top > 0) {
    const t = g.stack[--top];
    g.g_size[n]++;
    for (let d = 0; d < 4; d++) {
      const x = (t % CW) + 1 + FLOOD_X[d];
      const y = ((t / CW) | 0) + 1 + FLOOD_Y[d];
      if (open_at(S, x, y) && g.g_id[tile_i(x, y)] === 0) {
        g.g_id[tile_i(x, y)] = n;
        g.stack[top++] = tile_i(x, y);
      }
    }
  }
  return n;
}

// The middle tile of a way in's run, on the cell's side (as the page floods from it).
function mid_x(O, i) {
  const mid = (O.from[i] + O.to[i]) >> 1;
  if (O.side[i] === SIDE_UP || O.side[i] === SIDE_DOWN) return mid;
  return O.side[i] === SIDE_LEFT ? 1 : CW;
}

function mid_y(O, i) {
  const mid = (O.from[i] + O.to[i]) >> 1;
  if (O.side[i] === SIDE_LEFT || O.side[i] === SIDE_RIGHT) return mid;
  return O.side[i] === SIDE_UP ? 1 : CH;
}

function cmp_parts(a, b, g) {
  return g.g_size[b] - g.g_size[a] || a - b;
}

function ids_add(g, id) {
  for (let i = 0; i < g.g_nids; i++) {
    if (g.g_ids[i] === id) return;
  }
  g.g_ids[g.g_nids++] = id;
}

// The parts a way in's middle tile lies in.
function parts_of_ways(S, g) {
  for (let i = 0; i < S.O.n; i++) {
    const x = mid_x(S.O, i);
    const y = mid_y(S.O, i);
    if (!open_at(S, x, y)) continue;
    if (g.g_id[tile_i(x, y)] === 0) flood(S, x, y);
    ids_add(g, g.g_id[tile_i(x, y)]);
  }
}

// Every part of the cell, in the order their floods begin (a cell none of whose way ins is open ground).
function parts_of_all(S, g) {
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) {
      if (open_at(S, x, y) && g.g_id[tile_i(x, y)] === 0) flood(S, x, y);
    }
  }
  for (let k = 1; k <= g.g_n; k++) g.g_ids[g.g_nids++] = k;
}

export function ground_count(S) {
  const g = S.ground;
  g.g_id.fill(0);
  g.g_n = 0;
  g.g_nids = 0;
  parts_of_ways(S, g);
  if (g.g_nids === 0) parts_of_all(S, g);
  for (let i = 0; i < g.g_nids; i++) g.g_order[i] = g.g_ids[i];
  num_sort(g.g_order, g.g_nids, cmp_parts, g, g.g_tmp);
  return g.g_nids;
}

export function ground_free(S, lx, ly) {
  return lx >= 1 && ly >= 1 && lx <= CW && ly <= CH && S.ground.main[tile_i(lx, ly)] === 1 ? 1 : 0;
}

export function ground_pick(S, pick, F) {
  const g = S.ground;
  g.main.fill(0);
  F.has_ground = 0;
  if (g.g_nids > 0) {
    const part = g.g_order[Math.min(pick, g.g_nids - 1)];
    for (let i = 0; i < CELL_TILES; i++) g.main[i] = g.g_id[i] === part ? 1 : 0;
    F.has_ground = 1;
    F.ground_x = g.g_x[part];
    F.ground_y = g.g_y[part];
  }
  g.tn = 0;
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) {
      if (ground_free(S, x, y) === 0) continue;
      g.tx[g.tn] = x;
      g.ty[g.tn] = y;
      g.tn++;
    }
  }
}

export function pool_add(S, k, x, y, wt) {
  const P = S.pools[k];
  if (P.n >= POOL_CAP) {
    S.over++;
    return;
  }
  P.x[P.n] = x;
  P.y[P.n] = y;
  P.wt[P.n] = wt;
  P.n++;
}

// Drops every entry of the pool at the tile (a tile may hold more than one fruit).
export function pool_remove_at_xy(P, x, y) {
  let m = 0;
  for (let i = 0; i < P.n; i++) {
    if (P.x[i] === x && P.y[i] === y) continue;
    P.x[m] = P.x[i];
    P.y[m] = P.y[i];
    P.wt[m] = P.wt[i];
    m++;
  }
  P.n = m;
}

// ---- the pools ----

export function near_reed(S, lx, ly) {
  const R = S.reeds;
  for (let i = 0; i < R.n; i++) {
    if (lx >= R.x[i] - 1 && lx <= R.x[i] + R.w[i] && ly >= R.y[i] - 1 && ly <= R.y[i] + R.h[i]) return true;
  }
  return false;
}

// Fruit: on a bush's south tile (else its west one), and under the trees at a wood's edge (at most four trees within three tiles).
function fruit_pool(S) {
  const B = S.bushes;
  for (let i = 0; i < B.n; i++) {
    if (ground_free(S, B.x[i], B.y[i] + 1) === 1) pool_add(S, FIND_FRUIT, B.x[i], B.y[i] + 1, 1);
    else if (ground_free(S, B.x[i] - 1, B.y[i]) === 1) pool_add(S, FIND_FRUIT, B.x[i] - 1, B.y[i], 1);
  }
  const T = S.trees;
  for (let i = 0; i < T.n; i++) {
    if (ground_free(S, T.x[i], T.y[i] + 1) === 1 && cell_near(T, T.x[i], T.y[i], 3) <= 4) pool_add(S, FIND_FRUIT, T.x[i], T.y[i] + 1, 0.5);
  }
}

// The tile's own kinds: cups by water, reeds and shade; stones on sand, scree, by rocks and on cliffs; pods by slabs, roots and burrows;
// material by the Hollow Tree and in groves.
function tile_pools(S, lx, ly) {
  const t = cell_tt(S, lx, ly);
  const wet = cell_near_terrain(S, lx, ly, 2, WET_TERRAIN) === 1;
  const shade = cell_near(S.trees, lx, ly, 3) >= 3;
  const roots = cell_near(S.trees, lx, ly, 1) > 0 && shade;
  tile_dew(S, lx, ly, wet, shade);
  tile_stone(S, lx, ly, t, wet);
  tile_pod(S, lx, ly, t, roots);
  if (cell_near(S.hollow, lx, ly, 4) > 0 || roots) pool_add(S, FIND_MATERIAL, lx, ly, 1);
  if (BARE_TERRAIN[t] === 1) {
    S.bare.x[S.bare.n] = lx;
    S.bare.y[S.bare.n] = ly;
    S.bare.t[S.bare.n++] = t;
  }
}

// Cups by water, reeds and shade: a point each, half a point for shade.
function tile_dew(S, lx, ly, wet, shade) {
  const reed = near_reed(S, lx, ly);
  if (wet || reed || shade) pool_add(S, FIND_DEW, lx, ly, (wet ? 1 : 0) + (reed ? 1 : 0) + (shade ? 0.5 : 0));
}

// Stones on sand and scree that is dry, by rocks, and on cliffs.
function tile_stone(S, lx, ly, t, wet) {
  if ((t === TV_SAND || t === TV_SCREE) && !wet) pool_add(S, FIND_STONE, lx, ly, 1.5);
  else if (cell_near(S.rocks, lx, ly, 2) > 0) pool_add(S, FIND_STONE, lx, ly, 1);
  else if (t === TV_CLIFF) pool_add(S, FIND_STONE, lx, ly, 0.4);
}

// Pods by slabs, roots and burrows (a burrow is by thicket or scrub, not on sand or scree).
function tile_pod(S, lx, ly, t, roots) {
  const slab = cell_near(S.rocks, lx, ly, 1) > 0;
  const burrow = cell_near_terrain(S, lx, ly, 1, SOLID_TERRAIN) === 1 && t !== TV_SAND && t !== TV_SCREE;
  if (slab || roots || burrow) pool_add(S, FIND_POD, lx, ly, (slab ? 1.5 : 0) + (roots ? 1 : 0) + (burrow ? 0.7 : 0));
}

export function pools_make(S) {
  for (let k = 0; k < FIND_KINDS; k++) S.pools[k].n = 0;
  S.bare.n = 0;
  fruit_pool(S);
  for (let i = 0; i < S.ground.tn; i++) tile_pools(S, S.ground.tx[i], S.ground.ty[i]);
}
