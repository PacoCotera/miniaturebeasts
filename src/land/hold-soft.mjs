// Soft ground (reference gen7/hold.mjs:295-351, 353-363: softOf, wadeTiles, screeSite; tuliko-soft-7-1): the tiles the Tuliko crosses,
// laid on the ground the place already draws where the region's soft ground (edge.mjs soft_ground) names the cell or an edge.
//   land_soft_new()      the record SF, made once: each region's soft ground
//     (made for a seed when first asked) and the work of the two crossings
//   land_soft(S)         the cell's soft ground into S.soft: nwade with wade_x, wade_y (IR tiles); nscree with sc_side, sc_ei, sc_s
// A wade cell is water with land on its west and east: a two-row crossing at the narrowest stretch of water (6 tiles or so) between
// ground the west way in leads to and ground the east way in leads to becomes mud (the layout lays it). A scree edge is crossed by two
// tiles side by side along the border, the same pair from either cell (chosen from both cells' tiles and the edge's number): in each cell
// the crossing runs from the border inwards over the steep rock (lip and face tiles, which block) to the first ground that walks. A pair
// qualifies when, in both cells, both its lines meet walking ground within SCREE_RUN tiles and the steep rock holds at least one tile
// somewhere. sc_s is the pair's first line (the column, or the row on a west
// or east side) in IR tiles; the layout's two tiles are sc_s and sc_s + 1.
import { dice_start, dice_str, dice_int, dice_end } from '../rules/dice.mjs';
import { CW, CH } from './levels-k.mjs';
import { ATLAS } from './realm-k.mjs';
import { TV_WATER, TV_CLIFF, TV_THICKET } from './terrain-k.mjs';
import {
  NC, SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, SIDE_DX, SIDE_DY, SOFT_ORDER, edge_index, edge_work_new, soft_ground, step_cell,
} from './edge.mjs';
import { cliff_info } from './cliff.mjs';
import { land_cell } from './cell.mjs';
import { CELL_W, CELL_H, CELL_LIST_CAP } from './cell-k.mjs';
import { WALK_TERRAIN, CELL_TILES, MUD_MAX, SCREE_RUN, WADE_CAP, SCREE_CAP } from './hold-k.mjs';
import { cell_tt, cell_walks, cell_lip } from './hold-cell.mjs';

const REGIONS = ATLAS * ATLAS;
const NEXT_X = Int8Array.of(1, 0, 0, -1);   // the four neighbours in the order the crossing's search tries them
const NEXT_Y = Int8Array.of(0, 1, -1, 0);
const FLOOD_X = Int8Array.of(1, -1, 0, 0);  // and the order the flood tries them
const FLOOD_Y = Int8Array.of(0, 0, 1, -1);
const UNSET = -2;
const START = -1;

function wayups_new() {
  const list = [];
  const pool = [];
  for (let i = 0; i < CELL_LIST_CAP; i++) pool.push({ x: 0, y: 0, w: 0, h: 0 });
  return { list, pool };
}

export function land_soft_new() {
  const SF = {
    seed: new Float64Array(REGIONS).fill(NaN), wade: [], scree: [], work: edge_work_new(),
    nwade: 0, wade_x: new Int32Array(WADE_CAP), wade_y: new Int32Array(WADE_CAP),
    nscree: 0, sc_side: new Int8Array(SCREE_CAP), sc_ei: new Int32Array(SCREE_CAP), sc_s: new Int32Array(SCREE_CAP),
    west: new Uint8Array(CELL_TILES), east: new Uint8Array(CELL_TILES), mark: new Uint8Array(CELL_TILES),
    prev: new Int32Array(CELL_TILES), q: new Int32Array(CELL_TILES), path: new Int32Array(CELL_TILES),
    nb_terrain: new Uint8Array(CELL_W * CELL_H), blocks_a: null, blocks_b: null,
    ir_a: { w: CELL_W, h: CELL_H, terrain: null, wayups: null }, ir_b: { w: CELL_W, h: CELL_H, terrain: null, wayups: null },
    wu_a: wayups_new(), wu_b: wayups_new(), rules: { cliffV: TV_CLIFF, P: { faceRows: 0 } },
  };
  for (let r = 0; r < REGIONS; r++) {
    SF.wade.push(new Uint8Array(NC));
    SF.scree.push(new Uint8Array(2 * NC));
  }
  return SF;
}

// The soft ground of the region r of the seed, made when first asked and kept.
function region_soft(S, r) {
  const SF = S.soft;
  if (SF.seed[r] !== S.seed) {
    const G = S.C.W.regions[r];
    soft_ground(G, S.seed, G.biome, SF.work, SF.wade[r], SF.scree[r]);
    SF.seed[r] = S.seed;
  }
}

function in_own(x, y) {
  return x >= 1 && y >= 1 && x <= CW && y <= CH;
}

function tile_i(x, y) {
  return (y - 1) * CW + x - 1;
}

// A tile of the cell's own that walks and is no lip.
function open_at(S, x, y) {
  return in_own(x, y) && cell_walks(S, x, y) === 1 && cell_lip(S, x, y) === 0;
}

// The tiles the way ins of one side lead to: a flood (depth first, as
// the reference's stack) from the open tiles of each run's border column.
function flood_side(S, SF, side, mask) {
  mask.fill(0);
  let top = 0;
  const O = S.O;
  const x = side === SIDE_LEFT ? 1 : CW;
  for (let i = 0; i < O.n; i++) {
    if (O.side[i] !== side) continue;
    for (let q = O.from[i]; q <= O.to[i]; q++) top = flood_add(mask, SF.q, top, tile_i(x, q), open_at(S, x, q));
  }
  while (top > 0) {
    const t = SF.q[--top];
    for (let d = 0; d < 4; d++) {
      const x2 = (t % CW) + 1 + FLOOD_X[d];
      const y2 = ((t / CW) | 0) + 1 + FLOOD_Y[d];
      top = flood_add(mask, SF.q, top, tile_i(x2, y2), open_at(S, x2, y2));
    }
  }
}

// The tile t joins the flood when it is open and not yet in the mask: answers the stack's new top.
function flood_add(mask, stack, top, t, open) {
  if (!open || mask[t] === 1) return top;
  mask[t] = 1;
  stack[top] = t;
  return top + 1;
}

function water_at(S, x, y) {
  return in_own(x, y) && cell_tt(S, x, y) === TV_WATER;
}

// Does a tile beside (x, y) hold the mask?
function beside(mask, x, y) {
  for (let d = 0; d < 4; d++) {
    const x2 = x + NEXT_X[d];
    const y2 = y + NEXT_Y[d];
    if (in_own(x2, y2) && mask[tile_i(x2, y2)] === 1) return true;
  }
  return false;
}

// The water tiles by ground the west way in leads to, then outwards over water (breadth first) to the first tile by ground the east way
// in leads to (east first on ties, so a straight crossing wins); answers its index, or -1.
function crossing_goal(S, SF) {
  let tail = 0;
  SF.prev.fill(UNSET);
  for (let y = 1; y <= CH; y++) {
    for (let x = 1; x <= CW; x++) {
      if (!water_at(S, x, y) || !beside(SF.west, x, y)) continue;
      SF.prev[tile_i(x, y)] = START;
      SF.q[tail++] = tile_i(x, y);
    }
  }
  for (let head = 0; head < tail; head++) {
    const t = SF.q[head];
    const x = (t % CW) + 1;
    const y = ((t / CW) | 0) + 1;
    if (beside(SF.east, x, y)) return t;
    for (let d = 0; d < 4; d++) {
      const x2 = x + NEXT_X[d];
      const y2 = y + NEXT_Y[d];
      if (!water_at(S, x2, y2) || SF.prev[tile_i(x2, y2)] !== UNSET) continue;
      SF.prev[tile_i(x2, y2)] = t;
      SF.q[tail++] = tile_i(x2, y2);
    }
  }
  return -1;
}

function wade_push(SF, x, y) {
  SF.wade_x[SF.nwade] = x;
  SF.wade_y[SF.nwade] = y;
  SF.nwade++;
}

// The crossing: its path of water, then a second row beside it (south of a tile, else east of it).
function wade_tiles(S, SF) {
  SF.nwade = 0;
  flood_side(S, SF, SIDE_LEFT, SF.west);
  flood_side(S, SF, SIDE_RIGHT, SF.east);
  const goal = crossing_goal(S, SF);
  if (goal < 0) return;
  let n = 0;
  for (let t = goal; t !== START; t = SF.prev[t]) SF.path[n++] = t;
  if (n > MUD_MAX) return;
  SF.mark.fill(0);
  for (let i = 0; i < n; i++) {
    SF.mark[SF.path[i]] = 1;
    wade_push(SF, (SF.path[i] % CW) + 1, ((SF.path[i] / CW) | 0) + 1);
  }
  for (let i = 0; i < n; i++) {
    const x = (SF.path[i] % CW) + 1;
    const y = ((SF.path[i] / CW) | 0) + 1;
    if (water_at(S, x, y + 1) && SF.mark[tile_i(x, y + 1)] === 0) {
      SF.mark[tile_i(x, y + 1)] = 1;
      wade_push(SF, x, y + 1);
    } else if (water_at(S, x + 1, y) && SF.mark[tile_i(x + 1, y)] === 0) {
      SF.mark[tile_i(x + 1, y)] = 1;
      wade_push(SF, x + 1, y);
    }
  }
}

// ---- scree ----

// The tile of the line j at depth d from the border on the side: IR tiles.
function line_x(side, j, d) {
  if (side === SIDE_UP || side === SIDE_DOWN) return j;
  return side === SIDE_RIGHT ? CW - d : 1 + d;
}

function line_y(side, j, d) {
  if (side === SIDE_LEFT || side === SIDE_RIGHT) return j;
  return side === SIDE_DOWN ? CH - d : 1 + d;
}

// The line j from the border: the steep rock tiles it crosses, or -1 when it meets no walking ground within SCREE_RUN. blocks are the
// cells the cliff blocks (cliff_info); terrain is the cell's area, CELL_W wide.
function line_run(blocks, terrain, side, j) {
  let n = 0;
  for (let d = 0; d <= SCREE_RUN; d++) {
    const lx = line_x(side, j, d);
    const ly = line_y(side, j, d);
    const t = lx < 0 || ly < 0 || lx >= CELL_W || ly >= CELL_H ? TV_THICKET : terrain[ly * CELL_W + lx];
    const rock = WALK_TERRAIN[t] === 1 || t === TV_CLIFF;
    if (!rock) return -1;
    if (blocks[ly * CELL_W + lx] === 0) return n;
    n++;
  }
  return -1;
}

function pair_key(seed, ei, j) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'scree'), ei), j));
}

// The way ups as the objects the cliff rules read, in the cell's own tile frame: from the list L, less (x0, y0) (the cell's first tile
// when L is in world tiles, 0 when it is in the frame already).
function wayups_fill(W, L, x0, y0) {
  W.list.length = 0;
  for (let i = 0; i < L.n; i++) {
    const o = W.pool[i];
    o.x = L.x[i] - x0;
    o.y = L.y[i] - y0;
    o.w = L.w[i];
    o.h = L.h[i];
    W.list.push(o);
  }
}

// The blocked cells of a cell's area with the way ups given.
function blocks_of(SF, ir, terrain, W) {
  ir.terrain = terrain;
  ir.wayups = W.list;
  return cliff_info(ir, SF.rules).block;
}

// The runs of the lines j and j + 1 on both sides of the edge, summed; -1 when any of the four is no crossing.
function pair_runs(S, SF, mine, theirs, side, back, j) {
  const a = line_run(mine, S.terrain, side, j);
  const b = line_run(mine, S.terrain, side, j + 1);
  const c = line_run(theirs, SF.nb_terrain, back, j);
  const d = line_run(theirs, SF.nb_terrain, back, j + 1);
  return a < 0 || b < 0 || c < 0 || d < 0 ? -1 : a + b + c + d;
}

// The first line of the best pair of the edge ei on the side (the smallest hash among the pairs that qualify), or -1.
function scree_site(S, SF, side, ei) {
  const nb = land_cell(S.C, S.X + SIDE_DX[side], S.Y + SIDE_DY[side]);
  SF.nb_terrain.set(nb.terrain);
  wayups_fill(SF.wu_a, S.way, 0, 0);
  wayups_fill(SF.wu_b, nb.wayups, nb.x0, nb.y0);
  SF.rules.P.faceRows = S.C.rule.faceRows;
  const mine = blocks_of(SF, SF.ir_a, S.terrain, SF.wu_a);
  const theirs = blocks_of(SF, SF.ir_b, SF.nb_terrain, SF.wu_b);
  const back = (side + 2) & 3;
  const len = side === SIDE_UP || side === SIDE_DOWN ? CW : CH;
  let best = -1;
  let key = 0;
  for (let j = 1; j < len; j++) {
    const sum = pair_runs(S, SF, mine, theirs, side, back, j);
    if (sum < 1) continue;
    const k = pair_key(S.seed, ei, j);
    if (best < 0 || k < key) {
      key = k;
      best = j;
    }
  }
  return best;
}

function scree_edges(S, SF) {
  SF.nscree = 0;
  const scree = SF.scree[S.r];
  for (let s = 0; s < SOFT_ORDER.length; s++) {
    const side = SOFT_ORDER[s];
    if (step_cell(S.c, side) < 0) continue;
    const ei = edge_index(S.c, side);
    if (scree[ei] === 0) continue;
    const at = scree_site(S, SF, side, ei);
    if (at < 0) continue;
    SF.sc_side[SF.nscree] = side;
    SF.sc_ei[SF.nscree] = ei;
    SF.sc_s[SF.nscree] = at;
    SF.nscree++;
  }
}

export function land_soft(S) {
  const SF = S.soft;
  region_soft(S, S.r);
  SF.nwade = 0;
  if (SF.wade[S.r][S.c] === 1) wade_tiles(S, SF);
  scree_edges(S, SF);
}
