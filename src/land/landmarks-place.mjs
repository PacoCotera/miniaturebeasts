// The placing of one region's landmarks (reference gen7/landmarks.mjs:47-110, regionLandmarks), on a work record P made once by
// land_lm_work_new. A landmark of a region is a function of the realm and of the Hollow Tree sites of its own slot and the eight slots
// round it, and of nothing else: the other kinds stand at least LM_KIND_EDGE cells in from their region's edge, so those of two regions are
// always seven or more apart, and only a Hollow Tree (placed first, on any cell of its region) can crowd another region's cell.
//   land_lm_place(C, D, P, G, d0)   places the landmarks of the region G of the seed C holds (D is the seed's decor, d0 the distance in
//                                   cells from every cell to the nearest trail); the answer is P.mn entries of P.mine, each an entry of
//                                   P (kind, X, Y, tile, name), in the order row then column, the unnamed left out
// P, key by key: n, kind, X, Y, ax, ay, tx, ty (the placed landmarks, Int32Array(LM_PLACED_CAP): the region's own and the Hollow Trees of
// the neighbours that stand beside them; tx and ty the Hollow Tree's own tile, -1 for the other kinds), name (a name's index in its kind's
// list, -1 for none), mn and mine (the own entries' indexes, in order).
import { MW, MH, ATLAS } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { L_MEADOW, L_ROCK, L_POND, L_WATER } from './realm-level-k.mjs';
import { CROSS_SOUTH } from './region-k.mjs';
import { NC } from './edge.mjs';
import { num_sort } from './num.mjs';
import { decor_hollow_reach, decor_hollow_site_of } from './decor.mjs';
import { LM_HOLLOW, LM_WINDSTEP, LM_SPLIT, LM_REEDPOOL, LM_KINDS, LM_SPACING, LM_KIND_SPACING, LM_KIND_EDGE, LM_SHARE, LM_SIGNATURE,
  LM_PLACED_CAP, LM_NAME_WORDS, LM_NAME_MAX } from './landmarks-k.mjs';
import { lm_cell_key, lm_turn, lm_name_key } from './landmarks-hash.mjs';

const TRAIL_NEAR = 2;       // within this many places of the realm's trail first

export function land_lm_work_new() {
  const P = {
    n: 0, kind: new Int32Array(LM_PLACED_CAP), X: new Int32Array(LM_PLACED_CAP), Y: new Int32Array(LM_PLACED_CAP),
    ax: new Int32Array(LM_PLACED_CAP), ay: new Int32Array(LM_PLACED_CAP), tx: new Int32Array(LM_PLACED_CAP),
    ty: new Int32Array(LM_PLACED_CAP), name: new Int32Array(LM_PLACED_CAP), mn: 0, mine: new Int32Array(LM_PLACED_CAP),
    mine_tmp: new Int32Array(LM_PLACED_CAP), cand: [], cn: new Int32Array(LM_KINDS), done: new Uint8Array(LM_KINDS * NC),
    tmp: new Int32Array(NC), fit_c: new Int32Array(NC), fit_x: new Int32Array(NC), fit_y: new Int32Array(NC), nfit: 0,
    site: { x: 0, y: 0, ax: 0, ay: 0 }, reach: { x0: 0, y0: 0, x1: 0, y1: 0 }, seed: 0, rax: 0, ray: 0, rkind: 0, d0: null,
    name_ord: new Int32Array(LM_NAME_MAX), name_tmp: new Int32Array(LM_NAME_MAX), over: 0, order: new Int32Array(3),
    count: new Int32Array(LM_KINDS),
  };
  for (let k = 0; k < LM_KINDS; k++) P.cand.push(new Int32Array(NC));
  return P;
}

function cell_x(P, c) {
  return P.rax * MW + (c % MW);
}

function cell_y(P, c) {
  return P.ray * MH + ((c / MW) | 0);
}

// A new entry of the region's own slot with no tile of its own and no name; its index, or -1 (counted in P.over) when P is full.
function lm_add(P, kind, X, Y) {
  if (P.n === LM_PLACED_CAP) {
    P.over++;
    return -1;
  }
  const i = P.n++;
  P.kind[i] = kind;
  P.X[i] = X;
  P.Y[i] = Y;
  P.ax[i] = P.rax;
  P.ay[i] = P.ray;
  P.tx[i] = -1;
  P.ty[i] = -1;
  P.name[i] = -1;
  return i;
}

// A cell fits when it keeps the spacing from every landmark placed: the wider one from its own kind.
function lm_ok(P, X, Y, kind) {
  for (let i = 0; i < P.n; i++) {
    const gap = Math.max(Math.abs(P.X[i] - X), Math.abs(P.Y[i] - Y));
    if (gap < (P.kind[i] === kind ? LM_KIND_SPACING : LM_SPACING)) return false;
  }
  return true;
}

// ---- the Hollow Tree first: its clearing is the decor's, one a Woods or Tallwood region ----

// A neighbour's tree matters only if it can stand within two cells of this region (its search box, in cells, widened by two, meets the
// region's): else it is not made here.
function tree_reaches(D, P, nx, ny) {
  const r = P.reach;
  if (decor_hollow_reach(D, nx, ny, r) === 0) return false;
  const x0 = P.rax * MW;
  const y0 = P.ray * MH;
  if (((r.x1 / CW) | 0) + LM_SPACING - 1 < x0 || ((r.x0 / CW) | 0) - LM_SPACING + 1 > x0 + MW - 1) return false;
  return !(((r.y1 / CH) | 0) + LM_SPACING - 1 < y0 || ((r.y0 / CH) | 0) - LM_SPACING + 1 > y0 + MH - 1);
}

// The Hollow Tree of the slot (nx, ny), if it has one: an entry that carries its own slot and tile.
function tree_add(D, P, nx, ny) {
  const s = P.site;
  if (decor_hollow_site_of(D, nx, ny, s) === 0) return;
  const i = lm_add(P, LM_HOLLOW, (s.x / CW) | 0, (s.y / CH) | 0);
  if (i < 0) return;
  P.ax[i] = s.ax;
  P.ay[i] = s.ay;
  P.tx[i] = s.x;
  P.ty[i] = s.y;
}

function hollow_first(D, P) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = P.rax + dx;
      const ny = P.ray + dy;
      const own = dx === 0 && dy === 0;
      if (nx >= 0 && ny >= 0 && nx < ATLAS && ny < ATLAS && (own || tree_reaches(D, P, nx, ny))) tree_add(D, P, nx, ny);
    }
  }
}

// ---- the candidates of the region's other kinds ----

function edge_cell(c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  return x < LM_KIND_EDGE || y < LM_KIND_EDGE || x >= MW - LM_KIND_EDGE || y >= MH - LM_KIND_EDGE;
}

function cand_add(P, kind, c) {
  P.cand[kind][P.cn[kind]++] = c;
}

// Windstep: a meadow cell by a south stair that is on the main land.
function windstep_cands(G, P) {
  for (let j = 0; j < G.ncross; j++) {
    if (G.cross_side[j] !== CROSS_SOUTH) continue;
    const c0 = G.cross_c[j];
    const lo = c0 + MW;
    let c = -1;
    if (G.land[c0] === L_MEADOW && G.comp[c0] !== 0) c = c0;
    else if (G.land[lo] === L_MEADOW && G.comp[lo] !== 0) c = lo;
    if (c >= 0 && !edge_cell(c)) cand_add(P, LM_WINDSTEP, c);
  }
}

function by_open_water(G, c) {
  for (let k = 0; k < 4; k++) {
    const n = c + (k === 0 ? -1 : k === 1 ? 1 : k === 2 ? -MW : MW);
    if (G.land[n] === L_WATER && G.ford[n] === 0) return true;
  }
  return false;
}

// The Split Stone's rock cells (not the gate or the deep) and the Reedpool's pond cells by open water.
function stone_pool_cands(G, P) {
  for (let c = 0; c < NC; c++) {
    if (G.comp[c] === 0 || G.island[c] === 1 || edge_cell(c)) continue;
    if (G.land[c] === L_ROCK && c !== G.gate && c !== G.deep) cand_add(P, LM_SPLIT, c);
    if (G.land[c] === L_POND && by_open_water(G, c)) cand_add(P, LM_REEDPOOL, c);
  }
}

// The order of a kind's candidates: within two places of the trail first (not for the Windstep), then the hashed key, then the cell.
function cmp_cells(a, b, P) {
  const byTrail = P.rkind !== LM_WINDSTEP ? trail_rank(P, a) - trail_rank(P, b) : 0;
  if (byTrail !== 0) return byTrail;
  const ka = lm_cell_key(P.seed, P.rkind, P.rax, P.ray, a);
  const kb = lm_cell_key(P.seed, P.rkind, P.rax, P.ray, b);
  return ka !== kb ? ka - kb : a - b;
}

function trail_rank(P, c) {
  return P.d0[cell_y(P, c) * (MW * ATLAS) + cell_x(P, c)] <= TRAIL_NEAR ? 0 : 1;
}

function cands_sort(P) {
  for (const kind of [LM_WINDSTEP, LM_SPLIT, LM_REEDPOOL]) {
    P.rkind = kind;
    num_sort(P.cand[kind], P.cn[kind], cmp_cells, P, P.tmp);
  }
}

// ---- taking cells ----

// The first of a kind's cells (in its order) not yet taken that keeps the spacing.
function take(P, kind) {
  for (let i = 0; i < P.cn[kind]; i++) {
    const c = P.cand[kind][i];
    if (P.done[kind * NC + c] === 1) continue;
    const X = cell_x(P, c);
    const Y = cell_y(P, c);
    if (!lm_ok(P, X, Y, kind)) continue;
    P.done[kind * NC + c] = 1;
    lm_add(P, kind, X, Y);
    return true;
  }
  return false;
}

// How many cells of a kind the region holds at the kind's own spacing (greedy over its cells in order).
function fit_count(P, kind) {
  let n = 0;
  for (let i = 0; i < P.cn[kind]; i++) {
    const X = cell_x(P, P.cand[kind][i]);
    const Y = cell_y(P, P.cand[kind][i]);
    let clear = true;
    for (let j = 0; j < n && clear; j++) clear = Math.max(Math.abs(P.fit_x[j] - X), Math.abs(P.fit_y[j] - Y)) >= LM_KIND_SPACING;
    if (!clear) continue;
    P.fit_x[n] = X;
    P.fit_y[n] = Y;
    n++;
  }
  return n;
}

// The cells of a kind that still fit, into P.fit_*.
function fits_collect(P, kind) {
  P.nfit = 0;
  for (let i = 0; i < P.cn[kind]; i++) {
    const c = P.cand[kind][i];
    const X = cell_x(P, c);
    const Y = cell_y(P, c);
    if (P.done[kind * NC + c] === 1 || !lm_ok(P, X, Y, kind)) continue;
    P.fit_c[P.nfit] = c;
    P.fit_x[P.nfit] = X;
    P.fit_y[P.nfit] = Y;
    P.nfit++;
  }
}

// The extras pack tight: of the cells that still fit, the one that shuts out the fewest other cells of its kind (min-degree
// greedy), ties by the hashed order.
function take_tight(P, kind) {
  fits_collect(P, kind);
  if (P.nfit === 0) return false;
  let best = -1;
  let best_n = 1000000000;
  for (let i = 0; i < P.nfit; i++) {
    let n = 0;
    for (let j = 0; j < P.nfit; j++) {
      if (j !== i && Math.max(Math.abs(P.fit_x[i] - P.fit_x[j]), Math.abs(P.fit_y[i] - P.fit_y[j])) < LM_KIND_SPACING) n++;
    }
    if (n < best_n) {
      best_n = n;
      best = i;
    }
  }
  P.done[kind * NC + P.fit_c[best]] = 1;
  lm_add(P, kind, P.fit_x[best], P.fit_y[best]);
  return true;
}

function own_count(P, kind) {
  let n = 0;
  for (let i = 0; i < P.n; i++) if (P.kind[i] === kind && P.ax[i] === P.rax && P.ay[i] === P.ray) n++;
  return n;
}

function land_cells(G) {
  let n = 0;
  for (let c = 0; c < NC; c++) if (G.land[c] !== L_WATER && G.island[c] === 0) n++;
  return n;
}

// The region's own kind: the lattice kind of its slot, turned by the seed, if the region holds at least two of it, spaced; else the next in
// turn; else the first it has a cell for.
function own_kind(P) {
  for (let i = 0; i < 3; i++) if (fit_count(P, P.order[i]) >= 2) return P.order[i];
  for (let i = 0; i < 3; i++) if (P.cn[P.order[i]] > 0) return P.order[i];
  return P.order[0];
}

function take_all(G, P) {
  const turn = lm_turn(P.seed);
  for (let i = 0; i < 3; i++) P.order[i] = LM_SIGNATURE[(P.rax + 2 * P.ray + turn + i) % 3];
  const own = own_kind(P);
  for (let i = 0; i < 3; i++) take(P, P.order[i]);
  const cap = Math.max(1, Math.ceil(LM_SHARE * land_cells(G)));
  while (own_count(P, own) < cap && take_tight(P, own));
  for (let i = 0; i < 3; i++) {
    const kind = P.order[i];
    if (kind !== own) while (own_count(P, kind) < cap && take_tight(P, kind));
  }
}

// ---- names: per region and kind, editorial's list in a hashed order, none twice in a region ----

function cmp_cell_order(a, b, P) {
  return P.Y[a] - P.Y[b] || P.X[a] - P.X[b];
}

function cmp_name(a, b, P) {
  const ka = lm_name_key(P.seed, P.rax, P.ray, P.rkind, a);
  const kb = lm_name_key(P.seed, P.rax, P.ray, P.rkind, b);
  return ka !== kb ? ka - kb : a - b;
}

// The own landmarks by row then column; each takes its kind's next name in the hashed order, and one past the list's end
// has none and is left out.
function name_mine(P) {
  let m = 0;
  for (let i = 0; i < P.n; i++) if (P.ax[i] === P.rax && P.ay[i] === P.ray) P.mine_tmp[m++] = i;
  num_sort(P.mine_tmp, m, cmp_cell_order, P, P.mine);
  const count = P.count.fill(0);
  P.mn = 0;
  for (let j = 0; j < m; j++) {
    const i = P.mine_tmp[j];
    const kind = P.kind[i];
    const nk = LM_NAME_WORDS[kind].length;
    for (let a = 0; a < nk; a++) P.name_ord[a] = a;
    P.rkind = kind;
    num_sort(P.name_ord, nk, cmp_name, P, P.name_tmp);
    const at = count[kind]++;
    P.name[i] = at < nk ? P.name_ord[at] : -1;
    if (P.name[i] >= 0) P.mine[P.mn++] = i;
  }
}

export function land_lm_place(C, D, P, G, d0) {
  P.seed = C.seed;
  P.rax = G.ax;
  P.ray = G.ay;
  P.d0 = d0;
  P.n = 0;
  P.over = 0;
  P.site.ax = G.ax;
  P.site.ay = G.ay;
  hollow_first(D, P);
  P.cn.fill(0);
  P.done.fill(0);
  windstep_cands(G, P);
  stone_pool_cands(G, P);
  cands_sort(P);
  take_all(G, P);
  name_mine(P);
}
