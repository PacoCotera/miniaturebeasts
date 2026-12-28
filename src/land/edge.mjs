// The land's edge model on a region's arrays (the reference's logic/world.mjs: cheb, man, cxy, cdist, passableIn, EDGE, G2, edgeIndex,
// edgeKindIn, canStepIn, SOFT,
// floodFrom, softValue, softGround, BANK, bankEdges, sideKind, stairPos). Pure: it reads a region record G and writes only the arrays it
// is handed.
// A cell is c = y * MW + x. A side is a code (SIDE_UP .. SIDE_LEFT, the order of the reference's SIDES). An edge index is 2 * c for the
// edge east of the cell and 2 * c + 1 for the
// edge south of it. The kinds of an edge are the codes EDGE_OPEN, EDGE_CLIFF, EDGE_RAMP; what a side is in the world is a code SK_* (the
// words are written only by the baker).
// G holds: land, ford, island, edge (bytes), comp, gate, level, and for soft ground wade (a byte a cell) and scree (a byte an edge), for
// banks `bank` (a byte an edge).
import { MW, MH } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_sort } from './num.mjs';
import { BIOME_MARSH, BIOME_MERES, BIOME_FELLS, BIOME_TARNS, BIOME_TALLWOOD, BIOME_COUNT } from './biome.mjs';

export const NC = MW * MH;
export const L_CLIFF = 5;
export const EDGE_OPEN = 0;
export const EDGE_CLIFF = 1;
export const EDGE_RAMP = 2;
export const SIDE_UP = 0;
export const SIDE_RIGHT = 1;
export const SIDE_DOWN = 2;
export const SIDE_LEFT = 3;
export const SIDE_DX = Int8Array.of(0, 1, 0, -1);
export const SIDE_DY = Int8Array.of(-1, 0, 1, 0);
// the reference's SOFT_DIRS order: up, down, left, right
export const SOFT_ORDER = Int8Array.of(SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT);

export const G2_START_REACH = 12;
export const G2_MIN_SHARE_PCT = 10;
export const G2_MIN_COMP_PCT = 70;
export const SOFT_WADE_N = 2;
export const SOFT_WADE_N_WET = 4;
export const SOFT_SCREE_N = 2;
export const SOFT_SCREE_N_HIGH = 3;
export const SOFT_SCREE_N_WET = 1;
export const SOFT_SCREE_N_TALLWOOD = 10;  // the port's own: the Tallwood is cut by scree (more ways over its shut walls)
// How many scree edges a land of each biome lays: the wet lands few, the high lands and the Tallwood more, the rest the reference's number.
const SCREE_N_OF = new Int8Array(BIOME_COUNT).fill(SOFT_SCREE_N);
SCREE_N_OF[BIOME_MARSH] = SOFT_SCREE_N_WET;
SCREE_N_OF[BIOME_MERES] = SOFT_SCREE_N_WET;
SCREE_N_OF[BIOME_FELLS] = SOFT_SCREE_N_HIGH;
SCREE_N_OF[BIOME_TARNS] = SOFT_SCREE_N_HIGH;
SCREE_N_OF[BIOME_TALLWOOD] = SOFT_SCREE_N_TALLWOOD;
export const SOFT_SHORTCUT_MIN = 6;
export const SOFT_POCKET_MIN = 2;
export const BANK_MIN = 3;
export const BANK_MAX = 5;
export const BANK_APART = 2;

export const SK_MAPEND = 0;
export const SK_OPEN = 1;
export const SK_STAIR = 2;
export const SK_CLIFF = 3;
export const SK_SCREE = 4;
export const SK_BANK = 5;
export const SK_WADE = 6;
export const SK_WATER = 7;
export const SK_WORDS = ['mapend', 'open', 'stair', 'cliff', 'scree', 'bank', 'wade', 'water'];

// ---- the cell helpers ----

export function cell_cheb(a, b) {
  return Math.max(Math.abs((a % MW) - (b % MW)), Math.abs(((a / MW) | 0) - ((b / MW) | 0)));
}

// cdist: the walking distance between two cells (the reference's man of their positions).
export function cell_dist(a, b) {
  return Math.abs((a % MW) - (b % MW)) + Math.abs(((a / MW) | 0) - ((b / MW) | 0));
}

// The cell one step from c toward side k, or -1 off the map.
export function step_cell(c, k) {
  const x = (c % MW) + SIDE_DX[k];
  const y = ((c / MW) | 0) + SIDE_DY[k];
  return x < 0 || y < 0 || x >= MW || y >= MH ? -1 : y * MW + x;
}

// passableIn(G, c, { sure }): not water (unless a ford, or a wade when sure), and not a cliff cell.
export function passable_in(G, c, sure) {
  const l = G.land[c];
  return (l !== L_WATER || G.ford[c] === 1 || (sure && G.wade !== null && G.wade[c] === 1)) && l !== L_CLIFF;
}

// edgeIndex(a, dir): the edge of cell a toward side k (the caller has checked the neighbour is on the map).
export function edge_index(a, k) {
  if (k === SIDE_RIGHT) return 2 * a;
  if (k === SIDE_LEFT) return 2 * (a - 1);
  return k === SIDE_DOWN ? 2 * a + 1 : 2 * (a - MW) + 1;
}

export function edge_kind_in(G, a, k) {
  return G.edge[edge_index(a, k)];
}

// What a bank option asks of canStepIn: BANK_NONE, BANK_ALL (every earth bank) or BANK_SET (the dug edges in G.bank_set, bytes an edge).
export const BANK_NONE = 0;
export const BANK_ALL = 1;
export const BANK_SET = 2;

// A cliff edge i that sure feet or an asked bank can cross.
function cliff_ok(G, i, sure, bank) {
  if (sure === 1 && G.scree !== null && G.scree[i] === 1) return true;
  if (bank === BANK_NONE || G.bank === null || G.bank[i] !== 1) return false;
  return bank === BANK_ALL || (G.bank_set !== null && G.bank_set[i] === 1);
}

// canStepIn(G, a, dir, { sure, bank }): sure is 0 or 1, bank one of BANK_*.
export function can_step_in(G, a, k, sure, bank) {
  const b = step_cell(a, k);
  if (b < 0 || !passable_in(G, b, sure === 1)) return false;
  const kind = edge_kind_in(G, a, k);
  if (kind === EDGE_OPEN || kind === EDGE_RAMP) return true;
  if (kind !== EDGE_CLIFF || (sure === 0 && bank === BANK_NONE)) return false;
  return cliff_ok(G, edge_index(a, k), sure, bank);
}

// ---- the work record of soft ground and banks ----

export function edge_work_new() {
  return {
    dist: new Int16Array(NC), dist2: new Int16Array(NC), q: new Int32Array(NC), kind: 0, v: 0,
    n: 0, c_i: new Int32Array(2 * NC), c_kind: new Uint8Array(2 * NC), c_v: new Int32Array(2 * NC), c_k: new Float64Array(2 * NC),
    c_order: new Int32Array(2 * NC), c_tmp: new Int32Array(2 * NC), took: new Int32Array(8),
  };
}

// Walking distance from src over the world as it is (no options), islands left out: dist (-1 where not reached).
export function flood_from(G, src, dist, q) {
  dist.fill(-1);
  let n = 0;
  q[n++] = src;
  dist[src] = 0;
  for (let h = 0; h < n; h++) {
    const c = q[h];
    for (let j = 0; j < 4; j++) {
      const k = SOFT_ORDER[j];
      const d = step_cell(c, k);
      if (d < 0 || dist[d] >= 0 || G.island[d] === 1 || !can_step_in(G, c, k, 0, BANK_NONE)) continue;
      dist[d] = dist[c] + 1;
      q[n++] = d;
    }
  }
  return n;
}

function count_outside(G, f) {
  let n = 0;
  for (let c = 0; c < NC; c++) if (f[c] >= 0 && G.comp[c] === 0) n++;
  return n;
}

// softValue(G, a, b): what crossing between cells a and b would open. Answers 1 with W.kind 0 (a pocket, W.v the cells outside G.comp)
// or 1 (a shortcut, W.v the walking steps today), or 0 for null.
export function soft_value(G, a, b, W) {
  if (G.island[a] === 1 || G.island[b] === 1) return 0;
  flood_from(G, a, W.dist, W.q);
  const da = W.dist;
  if (da[b] >= 0) {
    W.kind = 1;
    W.v = da[b];
    return da[b] >= SOFT_SHORTCUT_MIN ? 1 : 0;
  }
  if (G.comp[a] === G.comp[b]) return 0;
  let f = da;
  if (G.comp[a] === 1) {
    flood_from(G, b, W.dist2, W.q);
    f = W.dist2;
  }
  const n = count_outside(G, f);
  W.kind = 0;
  W.v = n;
  return n >= SOFT_POCKET_MIN ? 1 : 0;
}

// The cells of an edge i: a, and b its east or south neighbour.
function edge_a(i) {
  return i >> 1;
}
function edge_b(i) {
  return i & 1 ? (i >> 1) + MW : (i >> 1) + 1;
}

// edgeOk: the edge is on the map, and neither cell is the gate.
function edge_ok(G, i) {
  const a = i >> 1;
  const x = a % MW;
  const y = (a / MW) | 0;
  if (i & 1 ? y >= MH - 1 : x >= MW - 1) return false;
  return edge_a(i) !== G.gate && edge_b(i) !== G.gate;
}

function near_ramp_of(G, c) {
  for (let j = 0; j < 4; j++) {
    const k = SOFT_ORDER[j];
    if (step_cell(c, k) >= 0 && G.edge[edge_index(c, k)] === EDGE_RAMP) return true;
  }
  return false;
}

function near_ramp(G, i) {
  return near_ramp_of(G, edge_a(i)) || near_ramp_of(G, edge_b(i));
}

// The candidates' order: kind, then the larger value, then the hashed key, then the index.
function cmp_cand(p, q, W) {
  return W.c_kind[p] - W.c_kind[q] || W.c_v[q] - W.c_v[p] || W.c_k[p] - W.c_k[q] || W.c_i[p] - W.c_i[q];
}

function cand_add(W, i, k) {
  const n = W.n++;
  W.c_i[n] = i;
  W.c_kind[n] = W.kind;
  W.c_v[n] = W.v;
  W.c_k[n] = k;
}

function cand_sort(W) {
  for (let i = 0; i < W.n; i++) W.c_order[i] = i;
  num_sort(W.c_order, W.n, cmp_cand, W, W.c_tmp);
}

// hash(seed, a, b, n) with two words: the soft ground's keys (hash(seed, 'soft', 'w', c) has three).
function soft_key(seed, word, c) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'soft'), word), c));
}

function wade_dry(G, d) {
  return d >= 0 && G.land[d] !== L_WATER && G.land[d] !== L_CLIFF && G.island[d] === 0;
}

function island_near(G, c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx;
      const Y = y + dy;
      if (X >= 0 && Y >= 0 && X < MW && Y < MH && G.island[Y * MW + X] === 1) return true;
    }
  }
  return false;
}

function ford_or_stair_near(G, c) {
  for (let j = 0; j < 4; j++) {
    const k = SOFT_ORDER[j];
    const d = step_cell(c, k);
    if (d >= 0 && (G.ford[d] === 1 || G.edge[edge_index(c, k)] === EDGE_RAMP)) return true;
  }
  return false;
}

// A water cell a wade may stand on: not by an island, a ford or a stair edge.
function wade_site(G, c) {
  if (G.land[c] !== L_WATER || G.ford[c] === 1 || G.island[c] === 1) return false;
  return !island_near(G, c) && !ford_or_stair_near(G, c);
}

function wade_cands(G, seed, W) {
  W.n = 0;
  for (let c = 0; c < NC; c++) {
    if (!wade_site(G, c)) continue;
    const a = step_cell(c, SIDE_LEFT);
    const b = step_cell(c, SIDE_RIGHT);
    if (!wade_dry(G, a) || !wade_dry(G, b)) continue;
    if (G.edge[edge_index(c, SIDE_LEFT)] !== EDGE_OPEN || G.edge[edge_index(c, SIDE_RIGHT)] !== EDGE_OPEN) continue;
    if (soft_value(G, a, b, W) === 1) cand_add(W, c, soft_key(seed, 'w', c));
  }
}

function scree_site(G, i) {
  const a = edge_a(i);
  const b = edge_b(i);
  const la = G.land[a];
  const lb = G.land[b];
  if (Math.abs(G.level[a] - G.level[b]) !== 1 || la === L_WATER || lb === L_WATER || la === L_CLIFF || lb === L_CLIFF) return false;
  return (la === L_ROCK || lb === L_ROCK) && !near_ramp(G, i);
}

const L_ROCK = 2;

function scree_cands(G, seed, W) {
  W.n = 0;
  for (let i = 0; i < 2 * NC; i++) {
    if (G.edge[i] !== EDGE_CLIFF || !edge_ok(G, i) || !scree_site(G, i)) continue;
    if (soft_value(G, edge_a(i), edge_b(i), W) === 1) cand_add(W, i, soft_key(seed, 's', i));
  }
}

// softGround(G, seed): wade (a byte a cell) and scree (a byte an edge), the first few candidates of the order.
// biome is a code of biome.mjs.
export function soft_ground(G, seed, biome, W, wade, scree) {
  const wet = biome === BIOME_MARSH || biome === BIOME_MERES;
  wade.fill(0);
  scree.fill(0);
  wade_cands(G, seed, W);
  cand_sort(W);
  const nw = wet ? SOFT_WADE_N_WET : SOFT_WADE_N;
  for (let j = 0; j < Math.min(nw, W.n); j++) wade[W.c_i[W.c_order[j]]] = 1;
  scree_cands(G, seed, W);
  cand_sort(W);
  const ns = SCREE_N_OF[biome];
  for (let j = 0; j < Math.min(ns, W.n); j++) scree[W.c_i[W.c_order[j]]] = 1;
}

// A candidate bank edge is clear of the ones taken: no cell of either within BANK_APART of a cell of the other (Chebyshev).
function bank_apart(W, nt, i) {
  for (let t = 0; t < nt; t++) {
    const u = W.took[t];
    for (let p = 0; p < 2; p++) {
      for (let q = 0; q < 2; q++) {
        if (cell_cheb(p ? edge_b(u) : edge_a(u), q ? edge_b(i) : edge_a(i)) <= BANK_APART) return false;
      }
    }
  }
  return true;
}

function bank_bad(G, c) {
  return G.land[c] === L_ROCK || G.land[c] === L_CLIFF || G.land[c] === L_WATER;
}

function bank_cands(G, seed, W) {
  W.n = 0;
  for (let i = 0; i < 2 * NC; i++) {
    if (G.edge[i] !== EDGE_CLIFF || !edge_ok(G, i)) continue;
    const a = edge_a(i);
    const b = edge_b(i);
    if (Math.abs(G.level[a] - G.level[b]) !== 1 || bank_bad(G, a) || bank_bad(G, b)) continue;
    if (soft_value(G, a, b, W) === 1) cand_add(W, i, dice_end(dice_int(dice_str(dice_int(dice_start(), seed), 'bank'), i)));
  }
}

// bankEdges(G, seed): bank (a byte an edge). A generator 7 region (G.gen 7) has none.
export function bank_edges(G, seed, W, bank) {
  bank.fill(0);
  if (G.gen === 7) return;
  bank_cands(G, seed, W);
  cand_sort(W);
  const n = BANK_MIN + (dice_end(dice_str(dice_str(dice_int(dice_start(), seed), 'bank'), 'n')) % (BANK_MAX - BANK_MIN + 1));
  let nt = 0;
  for (let j = 0; j < W.n && nt < n; j++) {
    const i = W.c_i[W.c_order[j]];
    if (!bank_apart(W, nt, i)) continue;
    W.took[nt++] = i;
    bank[i] = 1;
  }
}

// sideKind(G, c, dir): the code SK_* of a side of a cell.
function cliff_kind(G, ei) {
  if (G.scree !== null && G.scree[ei] === 1) return SK_SCREE;
  return G.bank !== null && G.bank[ei] === 1 ? SK_BANK : SK_CLIFF;
}

export function side_kind(G, c, k) {
  const n = step_cell(c, k);
  if (n < 0) return SK_MAPEND;
  const kind = edge_kind_in(G, c, k);
  if (G.land[n] === L_CLIFF) return SK_WATER;
  if (kind === EDGE_RAMP) return SK_STAIR;
  if (kind === EDGE_CLIFF) return cliff_kind(G, edge_index(c, k));
  if (!can_step_in(G, c, k, 0, BANK_NONE)) return G.wade !== null && G.wade[n] === 1 ? SK_WADE : SK_WATER;
  return SK_OPEN;
}

// stairPos(seed, i, len): a stair's first tile along its side.
export function stair_pos(seed, i, len) {
  return len / 2 - 1 + (dice_end(dice_int(dice_str(dice_int(dice_start(), seed), 'stair'), i)) % 9) - 4;
}
