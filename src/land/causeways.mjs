// The pond causeways (reference gen7/place.mjs lines 418-475: pondCauseways; docs/land-maker-port.md, job 5b).
// The map walks a pond cell, but its water may leave a shore that the tile-level walk cannot reach (the one land link between two shores
// runs through the water). Only then is a causeway cut: the land of the window is labelled by what walks on to what, and for each pond
// cell with two or more open edges every shore on its open edges (a body of SHORE_MIN tiles or more) that is not joined to the largest
// one gets ONE path, 2 tiles wide, along the shortest way across the water to a shore already joined. The pond's middle 8 x 8 (what
// the cell-kind test reads) is never cut, nor is anything gate_put refuses.
// The reference's callbacks (walkAt, put, cellRegion) are gates-tiles.mjs's gate_walk, gate_put and gate_region on the gate's record K.
// The window's copy of the terrain (every pond cell reads the land as the gates left it, never as another pond cell's causeway changed
// it, so the order of the cells does not matter) is K.w.src (the passes' scratch, passes-work.mjs); the labelling and search queue is
// K.w.q. What this file adds to K:
//   comp (Int32Array W * H) the label of a walking tile, -1 for none; size[comp] its tiles (POND_COMP_CAP of them), ncomp their count
//   prev (Int32Array W * H) the way back along the search: -2 unseen, -1 a start
//   joined[comp] 1 for a shore already joined
//   sh_comp, sh_tile (nsh of them) the shore tiles of the cell's open edges in the order met, and the label of each
//   order (norder) the labels of those shores, largest first (order_tmp is the sort's scratch)
//   sides (nsides) the pond cell's open sides, as indexes of SIDE_EX; ox, oy the cell's first tile; hit the tile where a search met a
//   joined shore; rect (Int32Array 4) the area being labelled: x0, y0, x1, y1 in world tiles
import { MW, MH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { TV_CLIFF, TV_DEEP, TV_GRASS } from './terrain-k.mjs';
import { L_POND } from './realm-level-k.mjs';
import { SK_OPEN, SK_STAIR, SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT, side_kind } from './edge.mjs';
import { land_wide_at } from './ctx-cells.mjs';
import { land_inland } from './levels-coast.mjs';
import { num_sort } from './num.mjs';
import { COAST_REACH } from './ctx-k.mjs';
import { HX, HY, SHORE_MIN, POND_OUTER, POND_MID_LO, POND_MID_HI, POND_COMP_CAP } from './gates-k.mjs';
import { gate_walk, gate_put, gate_region } from './gates-tiles.mjs';

const SHORE_CAP = 2 * CW + 2 * CH;   // the tiles on the four sides of a cell
const DX4 = Int8Array.of(1, -1, 0, 0);
const DY4 = Int8Array.of(0, 0, 1, -1);
// The pond cell's four sides in the reference's order: the neighbour's step, the side of the pond cell that faces it, and the side of
// the neighbour that faces back.
const SIDE_EX = Int8Array.of(1, -1, 0, 0);
const SIDE_EY = Int8Array.of(0, 0, 1, -1);
const SIDE_OUT = Int8Array.of(SIDE_RIGHT, SIDE_LEFT, SIDE_DOWN, SIDE_UP);
const SIDE_IN = Int8Array.of(SIDE_LEFT, SIDE_RIGHT, SIDE_UP, SIDE_DOWN);

export function land_causeways_arrays(K) {
  const n = K.W * K.H;
  K.comp = new Int32Array(n);
  K.size = new Int32Array(POND_COMP_CAP);
  K.ncomp = 0;
  K.prev = new Int32Array(n);
  K.joined = new Uint8Array(POND_COMP_CAP);
  K.sh_comp = new Int32Array(SHORE_CAP);
  K.sh_tile = new Int32Array(SHORE_CAP);
  K.nsh = 0;
  K.order = new Int32Array(SHORE_CAP);
  K.order_tmp = new Int32Array(SHORE_CAP);
  K.norder = 0;
  K.sides = new Int8Array(4);
  K.nsides = 0;
  K.rect = new Int32Array(4);
  K.ox = 0;
  K.oy = 0;
  K.hit = -1;
}

function goes(kind) {
  return kind === SK_OPEN || kind === SK_STAIR;
}

function tile_of(K, gx, gy) {
  return (gy - K.gy0) * K.W + (gx - K.gx0);
}

function in_window(K, gx, gy) {
  return gx >= K.gx0 && gy >= K.gy0 && gx < K.gx0 + K.W && gy < K.gy0 + K.H;
}

// ---- labelling ----

// Labels with id the walking tiles joined to tile s, staying in the rect K.rect (x0, y0, x1, y1 in world tiles, the end excluded).
// Returns their count.
function label_flood(K, s, id) {
  const q = K.w.q;
  const R = K.rect;
  let n = 0;
  q[n++] = s;
  K.comp[s] = id;
  for (let h = 0; h < n; h++) {
    const x = K.gx0 + (q[h] % K.W);
    const y = K.gy0 + ((q[h] / K.W) | 0);
    for (let d = 0; d < 4; d++) {
      const x2 = x + DX4[d];
      const y2 = y + DY4[d];
      if (x2 < R[0] || y2 < R[1] || x2 >= R[2] || y2 >= R[3]) continue;
      const m = tile_of(K, x2, y2);
      if (K.comp[m] < 0 && gate_walk(K, K.w.src, x2, y2)) {
        K.comp[m] = id;
        q[n++] = m;
      }
    }
  }
  return n;
}

// The land is labelled inside the rect (the pond cell and the ring of one cell round it) only, so the cell and its neighbours' windows
// reach the same verdict.
function label_land(K, rx0, ry0, rx1, ry1) {
  K.rect[0] = rx0;
  K.rect[1] = ry0;
  K.rect[2] = rx1;
  K.rect[3] = ry1;
  K.comp.fill(-1);
  K.ncomp = 0;
  for (let gy = ry0; gy < ry1; gy++) {
    for (let gx = rx0; gx < rx1; gx++) {
      const s = tile_of(K, gx, gy);
      if (K.comp[s] >= 0 || !gate_walk(K, K.w.src, gx, gy)) continue;
      K.size[K.ncomp] = label_flood(K, s, K.ncomp);
      K.ncomp++;
    }
  }
}

// ---- the pond cell ----

function in_cell(K, x, y) {
  return x >= K.ox && y >= K.oy && x < K.ox + CW && y < K.oy + CH;
}

function in_middle(K, x, y) {
  const mx = K.ox + (CW >> 1);
  const my = K.oy + (CH >> 1);
  return x >= mx - POND_MID_LO && x < mx + POND_MID_HI && y >= my - POND_MID_LO && y < my + POND_MID_HI;
}

// May the tile be cut? Not the middle, not the two outer rings (what the neighbours' aprons read, and their windows may not hold this
// cell's verdict), not cliff, deep water or the coast band.
function cuttable(K, x, y) {
  if (!in_cell(K, x, y) || in_middle(K, x, y)) return false;
  if (x < K.ox + POND_OUTER || y < K.oy + POND_OUTER || x >= K.ox + CW - POND_OUTER || y >= K.oy + CH - POND_OUTER) return false;
  const v = K.w.src[tile_of(K, x, y)];
  return v !== TV_CLIFF && v !== TV_DEEP && land_inland(x, y) >= COAST_REACH;
}

// The cell's open edges into K.sides; returns how many. An edge is open from either cell's side; wide water is no edge to cross.
function open_sides(C, K, G, cx, cy) {
  const c = (cy % MH) * MW + (cx % MW);
  let n = 0;
  for (let s = 0; s < 4; s++) {
    const mx = cx + SIDE_EX[s];
    const my = cy + SIDE_EY[s];
    if (gate_region(C, mx, my) !== G || land_wide_at(C, mx, my)) continue;
    const m = (my % MH) * MW + (mx % MW);
    if (goes(side_kind(G, c, SIDE_OUT[s])) || goes(side_kind(G, m, SIDE_IN[s]))) K.sides[n++] = s;
  }
  K.nsides = n;
  return n;
}

// ---- the shores ----

// Is (x, y) a tile of the cell's edge on the side s?
function on_side(K, s, x, y) {
  const ex = SIDE_EX[s];
  const ey = SIDE_EY[s];
  if (ex !== 0 && x !== (ex > 0 ? K.ox + CW - 1 : K.ox)) return false;
  return ey === 0 || y === (ey > 0 ? K.oy + CH - 1 : K.oy);
}

// The tiles of the shores (bodies of SHORE_MIN tiles or more) on the cell's open edges, in the order met, into K.sh_comp and K.sh_tile.
function collect_shores(K) {
  let n = 0;
  for (let i = 0; i < K.nsides; i++) {
    for (let y = K.oy; y < K.oy + CH; y++) {
      for (let x = K.ox; x < K.ox + CW; x++) {
        if (!on_side(K, K.sides[i], x, y)) continue;
        const tile = tile_of(K, x, y);
        const k = K.comp[tile];
        if (k < 0 || K.size[k] < SHORE_MIN) continue;
        K.sh_comp[n] = k;
        K.sh_tile[n++] = tile;
      }
    }
  }
  K.nsh = n;
}

// The larger shore first, the lower label on a tie.
function shore_before(a, b, K) {
  return K.size[b] - K.size[a] || a - b;
}

// The labels of the shores met, once each, largest first (the first is the one the others are joined to).
function order_shores(K) {
  let n = 0;
  for (let e = 0; e < K.nsh; e++) {
    const k = K.sh_comp[e];
    if (K.joined[k] === 0) {
      K.joined[k] = 1;
      K.order[n++] = k;
    }
  }
  for (let i = 0; i < n; i++) K.joined[K.order[i]] = 0;
  num_sort(K.order, n, shore_before, K, K.order_tmp);
  K.norder = n;
}

// ---- the causeway ----

// One step of the search from tile cc towards direction d, for the shore k: a tile of a shore already joined ends it (K.hit); a tile that
// may be cut, or of the shore itself, joins the queue. Returns the queue's new length.
function search_step(K, cc, d, k, n) {
  const x = K.gx0 + (cc % K.W) + DX4[d];
  const y = K.gy0 + ((cc / K.W) | 0) + DY4[d];
  if (!in_cell(K, x, y)) return n;
  const m = tile_of(K, x, y);
  if (K.prev[m] !== -2) return n;
  const cm = K.comp[m];
  if (cm >= 0 && cm !== k) {
    if (K.joined[cm] !== 0) {
      K.prev[m] = cc;
      K.hit = m;
    }
    return n;
  }
  if (cm !== k && !cuttable(K, x, y)) return n;
  K.prev[m] = cc;
  K.w.q[n] = m;
  return n + 1;
}

// A breadth-first search from the tiles of shore k over water that may be cut, to the first tile of a joined shore: K.hit, -1 for none.
function search_joined(K, k) {
  const q = K.w.q;
  K.prev.fill(-2);
  K.hit = -1;
  let n = 0;
  for (let e = 0; e < K.nsh; e++) {
    if (K.sh_comp[e] !== k) continue;
    K.prev[K.sh_tile[e]] = -1;
    q[n++] = K.sh_tile[e];
  }
  for (let h = 0; h < n && K.hit < 0; h++) {
    for (let d = 0; d < 4; d++) {
      n = search_step(K, q[h], d, k, n);
      if (K.hit >= 0) break;
    }
  }
}

// The path from the hit back to the shore, 2 tiles wide: the tile and the one to its east, else the one below it.
function lay_causeway(K) {
  for (let m = K.prev[K.hit]; m >= 0 && K.prev[m] !== -1; m = K.prev[m]) {
    if (K.comp[m] >= 0) continue;
    const x = K.gx0 + (m % K.W);
    const y = K.gy0 + ((m / K.W) | 0);
    gate_put(K, x, y, TV_GRASS);
    if (cuttable(K, x + 1, y) && K.comp[tile_of(K, x + 1, y)] < 0) gate_put(K, x + 1, y, TV_GRASS);
    else if (cuttable(K, x, y + 1) && K.comp[tile_of(K, x, y + 1)] < 0) gate_put(K, x, y + 1, TV_GRASS);
  }
}

// The pond cell (cx, cy): every shore on its open edges not joined to the largest gets a causeway.
function cut_pond(C, K, cx, cy) {
  const G = gate_region(C, cx, cy);
  if (G === null || G.land[(cy % MH) * MW + (cx % MW)] !== L_POND) return;
  if (open_sides(C, K, G, cx, cy) < 2) return;
  K.ox = cx * CW;
  K.oy = cy * CH;
  if (!in_window(K, K.ox, K.oy) || !in_window(K, K.ox + CW - 1, K.oy + CH - 1)) return;
  label_land(K, K.ox - CW, K.oy - CH, K.ox + 2 * CW, K.oy + 2 * CH);
  collect_shores(K);
  order_shores(K);
  if (K.norder < 2) return;
  K.joined[K.order[0]] = 1;
  for (let i = 1; i < K.norder; i++) {
    search_joined(K, K.order[i]);
    if (K.hit < 0) continue;
    lay_causeway(K);
    K.joined[K.order[i]] = 1;
  }
  for (let i = 0; i < K.norder; i++) K.joined[K.order[i]] = 0;
}

// The causeways of the window of the cell (X, Y) (the window set by land_gates_window): the pond cells of the 3 x 3 cells round the
// centre.
export function land_pond_causeways(C, K, X, Y) {
  K.w.src.set(K.t);
  for (let j = HY - 1; j <= HY + 1; j++) {
    for (let i = HX - 1; i <= HX + 1; i++) cut_pond(C, K, X - HX + i, Y - HY + j);
  }
}
