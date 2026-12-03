// The meadow scatter (the reference's decor.mjs cellPieces, scatterIn, levels, peakOf; the art director's quiet-ground rule, map-rules
// meadow.scatter): one noise field on the world's 16 px master cells (a world tile
// is 3 x 3 of them): its top `patchShare` is the patch zone, a patch is the basin of one peak of the field; a patch has one dominant
// kind, thins from its centre to its edge, and its pieces grow from young at
// the edge to grown at the centre. Between patches a thin open scatter of single tufts and flecks. Pieces never overlap: each takes the
// first of up to four places in its cell whose foot box (0.7 of its width by
// a quarter of its height, one pixel clear) meets no piece of a higher hash and no prop's picture; a piece's fate depends only on
// higher-hash pieces round it, so a cell and its neighbour keep the same pieces.
// The pieces of a cell and the places taken are kept for one call in caches of fixed slots stamped with the call's number (a miss makes
// them again; the answer is the same).
// Doubles: the field's values, the quantiles of its sample, the density (lam), the step value, the 0.7 and 0.25 of a foot box, the
// jitter amount, each as the reference has them.
import { num_round, num_sort } from './num.mjs';
import { simplex_at } from './simplex.mjs';
import { H, U, TAG, TERR, SC_TUFT, SC_FLECK, SC_SLOTS, STEP_MID, STEP_YOUNG, STEP_GROWN, in_map } from './decor-k.mjs';
import { is_foot, near9, plain_of } from './decor-class.mjs';
import { cache_new, cache_get, cache_put, cache_has, cache_peek, MISS } from './decor-cache.mjs';

const PER = 3;
const CELL = 16;
const PC = 8;                  // pieces a cell can hold
const CELL_SLOTS = 1 << 15;
const RES_SLOTS = 1 << 17;
const PEAK_BITS = 16;
const OCC_CAP = 8192;          // the tiles of the props' bitmap: the checker's rectangles hold 1974, the unit test's 64 x 64 holds 6642
const LEVEL_CAP = 12288;      // the sample of the field's cells: about 12000; the most the 48 seeds and the stress seeds 62 and 173 make is 11880
const PATH_MAX = 60;
const NB_X = [1, -1, 0, 0, 1, -1, 1, -1];
const NB_Y = [0, 0, 1, -1, 1, 1, -1, -1];

export function scatter_make() {
  return {
    gen: 0, cellGen: new Int32Array(CELL_SLOTS), cellX: new Int32Array(CELL_SLOTS), cellY: new Int32Array(CELL_SLOTS),
        cnt: new Uint8Array(CELL_SLOTS), pres: new Uint8Array(CELL_SLOTS * PC),
    name: new Int32Array(CELL_SLOTS * PC), prio: new Float64Array(CELL_SLOTS * PC), tries: new Int32Array(CELL_SLOTS * PC * 8),
    resGen: new Int32Array(RES_SLOTS), resX: new Int32Array(RES_SLOTS), resY: new Int32Array(RES_SLOTS), resK: new Int8Array(RES_SLOTS),
        resV: new Int8Array(RES_SLOTS),
    wallGen: new Int32Array(CELL_SLOTS), wallX: new Int32Array(CELL_SLOTS), wallY: new Int32Array(CELL_SLOTS),
        wallV: new Uint8Array(CELL_SLOTS),
    fC: cache_new(18, true), peakC: cache_new(PEAK_BITS, false), peakX: new Int32Array(1 << PEAK_BITS),
        peakY: new Int32Array(1 << PEAK_BITS), peakV: new Float64Array(1 << PEAK_BITS),
    zone: { done: false, thr: 0, top: 0, over: 0, vals: new Float64Array(LEVEL_CAP), idx: new Int32Array(LEVEL_CAP),
        tmp: new Int32Array(LEVEL_CAP) }, path: new Int32Array(PATH_MAX * 2), peak: { x: 0, y: 0, v: 0 },
    walls: { n: 0, x: new Int32Array(8192), y: new Int32Array(8192), w: new Int32Array(8192), h: new Int32Array(8192) },
    occ: { x0: 0, y0: 0, w: 0, h: 0, over: 0, bits: new Uint8Array(OCC_CAP) },
  };
}

// A tile that may hold meadow: grass, plain, no lip, no tall wall, off the foot rows, not held by a prop's footprint.
export function grass_tile(D, x, y) {
  return in_map(D.L, x, y) && D.L.g(D.L.rec, x, y) === TERR.GRASS && plain_of(D, x, y) && !near9(D, x, y, 4) && !is_foot(D, x, y) &&
      D.L.mask(D.L.rec, x, y) < 2;
}

function occ_has(O, x, y) {
  return x >= O.x0 && y >= O.y0 && x < O.x0 + O.w && y < O.y0 + O.h && O.bits[(y - O.y0) * O.w + x - O.x0] === 1;
}

function tile_ok(D, x, y) {
  return in_map(D.L, x, y) && D.L.g(D.L.rec, x, y) === TERR.GRASS && grass_tile(D, x, y) && !occ_has(D.sc.occ, x, y);
}

// ---- the field and its quantiles ----
function field_at(D, cx, cy) {
  const C = D.sc.fC;
  if (cache_has(C, cx, cy)) return cache_peek(C, cx, cy);
  const v = simplex_at(D.scField, cx, cy);
  cache_put(C, cx, cy, v);
  return v;
}

function cmp_vals(a, b, vals) {
  return vals[a] < vals[b] ? -1 : vals[a] > vals[b] ? 1 : 0;
}

// The value at the share p of the sorted sample.
function quantile(vals, idx, n, p) {
  return vals[idx[Math.min(n - 1, Math.max(0, Math.floor(p * n)))]];
}

// The level above which a cell is in a patch (the quantile 1 - patchShare of an even sample of the map's cells) and the level of the
// highest peaks (0.995): made once. The sample has room for LEVEL_CAP cells; a map that would need more counts the rest in Z.over and
// is sampled to the cap.
function levels(D) {
  const Z = D.sc.zone;
  if (Z.done) return Z;
  const W3 = Math.max(D.L.w, 1) * PER, H3 = Math.max(D.L.h, 1) * PER, step = Math.max(1, Math.ceil(Math.sqrt((W3 * H3) / 12000)));
  const wanted = Math.ceil(W3 / step) * Math.ceil(H3 / step);
  Z.over = Math.max(0, wanted - LEVEL_CAP);
  let n = 0;
  for (let y = 0; y < H3; y += step) for (let x = 0; x < W3 && n < LEVEL_CAP; x += step) Z.vals[n++] = simplex_at(D.scField, x, y);
  for (let i = 0; i < n; i++) Z.idx[i] = i;
  num_sort(Z.idx, n, cmp_vals, Z.vals, Z.tmp);
  Z.thr = quantile(Z.vals, Z.idx, n, 1 - D.R.md.patchShare);
  Z.top = quantile(Z.vals, Z.idx, n, 0.995);
  Z.done = true;
  return Z;
}

// ---- the patch of a cell: the peak the steepest climb from it ends on (ties to the first of the eight neighbours) ----
function peak_put(S, cx, cy, p) {
  cache_put(S.peakC, cx, cy, 0);
  const i = peak_slot(S, cx, cy);
  S.peakX[i] = p.x;
  S.peakY[i] = p.y;
  S.peakV[i] = p.v;
}

function peak_slot(S, cx, cy) {
  const h = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663);
  return (h ^ (h >>> 15)) & S.peakC.mask;
}

function peak_get(S, cx, cy, out) {
  if (cache_get(S.peakC, cx, cy) === MISS) return false;
  const i = peak_slot(S, cx, cy);
  out.x = S.peakX[i];
  out.y = S.peakY[i];
  out.v = S.peakV[i];
  return true;
}

// The cell of the eight neighbours that is higher than (x, y) at the greatest height; (x, y) itself when none (the first of equals wins).
function climb_step(D, x, y, at) {
  let bx = x, by = y, bv = field_at(D, x, y);
  for (let i = 0; i < 8; i++) {
    const v = field_at(D, x + NB_X[i], y + NB_Y[i]);
    if (v > bv) {
      bv = v;
      bx = x + NB_X[i];
      by = y + NB_Y[i];
    }
  }
  at.x = bx;
  at.y = by;
}

// The peak of the cell's patch into D.sc.peak ({ x, y, v }).
function peak_of(D, cx, cy) {
  const S = D.sc, out = S.peak, at = { x: 0, y: 0 };
  if (peak_get(S, cx, cy, out)) return;
  let x = cx, y = cy, n = 0;
  for (; n < PATH_MAX; n++) {
    if (peak_get(S, x, y, out)) {
      for (let i = 0; i < n; i++) peak_put(S, S.path[i * 2], S.path[i * 2 + 1], out);
      return;
    }
    S.path[n * 2] = x;
    S.path[n * 2 + 1] = y;
    climb_step(D, x, y, at);
    if (at.x === x && at.y === y) {
      n++;
      break;
    }
    x = at.x;
    y = at.y;
  }
  const p = { x, y, v: field_at(D, x, y) };
  for (let i = 0; i < n; i++) peak_put(S, S.path[i * 2], S.path[i * 2 + 1], p);
  out.x = p.x;
  out.y = p.y;
  out.v = p.v;
}

// ---- the pieces of a cell ----
// The kind of a table (dominants, mixed) the draw u falls in: the running total of the shares, the last kind when none.
function pick_of(T, u) {
  let t = 0, last = -1;
  for (let i = 0; i < T.n; i++) {
    t += T.share[i];
    last = T.kind[i];
    if (u < t) return last;
  }
  return last;
}

function scu(D, salt, cx, cy, k) {
  return U(D.seed, TAG.SC + salt, cx, cy, k);
}

// The code of the sprite of a kind in a step: a fleck's six pictures, or a slot of the kind's slots, in the step, mirrored.
function sc_name(R, kind, step, u, m) {
  if (kind === SC_FLECK) return R.fleckBase + Math.floor(u * 6) * 2 + (m ? 1 : 0);
  return R.scBase[kind] + ((Math.floor(u * SC_SLOTS[kind].length) * 3 + step) * 2 + (m ? 1 : 0));
}

// The kind and the step of the k-th draw of a cell in a patch (inz) or between patches; kind -1 when the draw is dropped.
function draw_kind(D, cx, cy, k, inz, w, dom, out) {
  const R = D.R, md = R.md;
  if (!inz) {
    out.kind = scu(D, 7, cx, cy, k) < md.openTuft ? SC_TUFT : SC_FLECK;
    out.step = scu(D, 8, cx, cy, k) < 0.55 ? STEP_YOUNG : STEP_MID;
    return;
  }
  out.kind = scu(D, 3, cx, cy, k) < md.dominantShare ? dom : pick_of(R.mixedKinds, scu(D, 4, cx, cy, k));
  if (scu(D, 5, cx, cy, k) > R.kindKeep[out.kind]) {
    out.kind = -1;
    return;
  }
  const v = w + (scu(D, 6, cx, cy, k) - 0.5) * md.stepJitter;
  out.step = v > md.grownAbove ? STEP_GROWN : v < md.youngBelow ? STEP_YOUNG : STEP_MID;
}

// The four places of a piece (foot points, jittered for the kinds that stand jittered) into the cell data at i.
function piece_tries(D, cx, cy, k, kind, i) {
  const S = D.sc, md = D.R.md, jit = D.R.standJitter[kind] ? md.jitterAmount * CELL : 0;
  for (let t = 0; t < 4; t++) {
    let fx = cx * CELL + 1 + Math.floor(scu(D, 11 + 4 * t, cx, cy, k) * 14), fy = cy * CELL + 4 + Math.floor(scu(D, 12 + 4 * t, cx, cy,
        k) * 12);
    if (jit) {
      fx += num_round((scu(D, 13 + 4 * t, cx, cy, k) - 0.5) * 2 * jit);
      fy += num_round((scu(D, 14 + 4 * t, cx, cy, k) - 0.5) * 2 * jit);
    }
    S.tries[i * 8 + t * 2] = fx;
    S.tries[i * 8 + t * 2 + 1] = fy;
  }
}

// How many pieces a cell holds and in what patch: into the plan { n, inz, w, dom } (inz: the cell is in a patch, w its place from the
// edge 0 to the peak 1, dom the patch's dominant kind).
function cell_plan(D, cx, cy, plan) {
  const md = D.R.md, Z = levels(D);
  peak_of(D, cx, cy);
  const peak = D.sc.peak, f = field_at(D, cx, cy);
  plan.inz = f > Z.thr && peak.v > Z.thr;
  plan.w = plan.inz ? Math.min(1, Math.max(0, (f - Z.thr) / Math.max(peak.v - Z.thr, 1e-6))) : 0;
  const lam = plan.inz ? md.edge + (md.peak - md.edge) * plan.w : md.open;
  plan.n = Math.floor(lam);
  if (scu(D, 1, cx, cy, 0) < lam - plan.n) plan.n++;
  plan.dom = plan.inz ? pick_of(D.R.dominants, U(D.seed, TAG.SC + 2, peak.x, peak.y, 0)) : -1;
}

// The k-th piece of the cell into the slot's place; 0 when its draw is dropped or the set has no such picture.
function piece_make(D, slot, cx, cy, k, plan) {
  const S = D.sc, R = D.R, d = { kind: 0, step: 0 }, i = slot * PC + k;
  draw_kind(D, cx, cy, k, plan.inz, plan.w, plan.dom, d);
  if (d.kind < 0) return;
  const name = sc_name(R, d.kind, d.step, scu(D, 9, cx, cy, k), scu(D, 10, cx, cy, k) < 0.5);
  if (!R.decals.has[name]) return;
  S.pres[i] = 1;
  S.name[i] = name;
  S.prio[i] = H(D.seed, TAG.SC + 40, cx, cy, k);
  piece_tries(D, cx, cy, k, d.kind, i);
}

// The pieces a cell holds before the no-overlap rule, into the slot's place; none in a cell whose tile is not plain grass.
function cell_make(D, slot, cx, cy) {
  const S = D.sc, plan = { n: 0, inz: false, w: 0, dom: -1 };
  S.cnt[slot] = 0;
  for (let k = 0; k < PC; k++) S.pres[slot * PC + k] = 0;
  if (!tile_ok(D, Math.floor(cx / PER), Math.floor(cy / PER))) return;
  cell_plan(D, cx, cy, plan);
  for (let k = 0; k < plan.n && k < PC; k++) piece_make(D, slot, cx, cy, k, plan);
}

// The slot of the cell's pieces for this call (made if not yet). Valid until the next call of this function.
function cell_slot(D, cx, cy) {
  const S = D.sc, h = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663), slot = (h ^ (h >>> 15)) & (CELL_SLOTS - 1);
  if (S.cellGen[slot] === S.gen && S.cellX[slot] === cx && S.cellY[slot] === cy) return slot;
  cell_make(D, slot, cx, cy);
  S.cellGen[slot] = S.gen;
  S.cellX[slot] = cx;
  S.cellY[slot] = cy;
  return slot;
}

// A piece of a cell copied out (its slot may be taken by another cell), or null.
function piece_load(D, cx, cy, k) {
  const slot = cell_slot(D, cx, cy), S = D.sc, i = slot * PC + k;
  if (!S.pres[i]) return null;
  return { cx, cy, k, name: S.name[i], prio: S.prio[i], tries: S.tries.slice(i * 8, i * 8 + 8) };
}

// ---- rectangles: [x, y, w, h] as four numbers ----
function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

function walls_hit(W, x, y, w, h) {
  for (let i = 0; i < W.n; i++) if (overlaps(x, y, w, h, W.x[i], W.y[i], W.w[i], W.h[i])) return true;
  return false;
}

// The foot box of the sprite `name` whose foot stands at (fx, fy), written to the five numbers of `b`: x, y, w, h.
function foot_box(R, name, fx, fy, b) {
  const sw = R.decals.w[name], sh = R.decals.h[name], bw = Math.max(5, Math.floor(sw * 0.7)), bh = Math.max(3, Math.floor(sh * 0.25));
  b.x = fx - (bw >> 1);
  b.y = fy - bh + 1;
  b.w = bw;
  b.h = bh;
}

function before(a, b) {
  return a.prio < b.prio || (a.prio === b.prio && (a.cy < b.cy || (a.cy === b.cy && (a.cx < b.cx || (a.cx === b.cx && a.k < b.k)))));
}

// Is the cell clear of the props' pictures (no wall within a cell of it)?
function cell_free(D, cx, cy) {
  const S = D.sc, h = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663), slot = (h ^ (h >>> 15)) & (CELL_SLOTS - 1);
  if (S.wallGen[slot] === S.gen && S.wallX[slot] === cx && S.wallY[slot] === cy) return S.wallV[slot] === 1;
  const v = !walls_hit(S.walls, cx * CELL - CELL, cy * CELL - CELL, 3 * CELL, 3 * CELL);
  S.wallGen[slot] = S.gen;
  S.wallX[slot] = cx;
  S.wallY[slot] = cy;
  S.wallV[slot] = v ? 1 : 0;
  return v;
}

// Is the piece o (another piece, of a higher hash than c) accepted, and does its foot box meet the box `mine`?
function piece_meets(D, c, o, mine) {
  if (!o || (o.cx === c.cx && o.cy === c.cy && o.k === c.k) || !before(o, c)) return false;
  const r = resolve(D, o), ob = { x: 0, y: 0, w: 0, h: 0 };
  if (r < 0) return false;
  foot_box(D.R, o.name, o.tries[r * 2], o.tries[r * 2 + 1], ob);
  return overlaps(mine.x, mine.y, mine.w, mine.h, ob.x, ob.y, ob.w, ob.h);
}

// Does the box `mine` meet the foot box of an accepted piece of a higher hash within two cells of the piece c?
function blocked_by(D, c, mine) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      for (let k = 0; k < PC; k++) if (piece_meets(D, c, piece_load(D, c.cx + dx, c.cy + dy, k), mine)) return true;
    }
  }
  return false;
}

// Does the place t of the piece c work: on plain grass, clear of the props' pictures, and its foot box (a pixel clear) meets no
// accepted piece of a higher hash?
function place_ok(D, c, t) {
  const R = D.R, fx = c.tries[t * 2], fy = c.tries[t * 2 + 1];
  if (!tile_ok(D, Math.floor(fx / 48), Math.floor(fy / 48))) return false;
  if (!R.md.noOverlap) return true;
  if (walls_hit(D.sc.walls, fx - R.decals.ax[c.name], fy - R.decals.ay[c.name], R.decals.w[c.name], R.decals.h[c.name])) return false;
  const b = { x: 0, y: 0, w: 0, h: 0 };
  foot_box(R, c.name, fx, fy, b);
  return !blocked_by(D, c, { x: b.x - 1, y: b.y - 1, w: b.w + 2, h: b.h + 2 });
}

// The place a piece takes: the first of its four that works; -1 when none.
function resolve_compute(D, c) {
  if (!cell_free(D, c.cx, c.cy)) return -1;
  for (let t = 0; t < 4; t++) if (place_ok(D, c, t)) return t;
  return -1;
}

function resolve(D, c) {
  const S = D.sc, h = Math.imul(c.cx, 73856093) ^ Math.imul(c.cy, 19349663) ^ Math.imul(c.k, 40503),
      slot = (h ^ (h >>> 15)) & (RES_SLOTS - 1);
  if (S.resGen[slot] === S.gen && S.resX[slot] === c.cx && S.resY[slot] === c.cy && S.resK[slot] === c.k) return S.resV[slot];
  const v = resolve_compute(D, c);
  S.resGen[slot] = S.gen;
  S.resX[slot] = c.cx;
  S.resY[slot] = c.cy;
  S.resK[slot] = c.k;
  S.resV[slot] = v;
  return v;
}

// The scatter of a rectangle of tiles: the pieces whose foot lies in it, appended to the decal list `out`. The call's walls (the props'
// picture boxes) and its held tiles (the occupied bitmap) are in D.sc.
export function scatter_in(D, x0, y0, x1, y1, out) {
  const S = D.sc;
  S.gen++;
  for (let cy = y0 * PER - 2; cy <= y1 * PER + PER + 1; cy++) {
    for (let cx = x0 * PER - 2; cx <= x1 * PER + PER + 1; cx++) {
      for (let k = 0; k < PC; k++) {
        const c = piece_load(D, cx, cy, k);
        if (!c) continue;
        const t = resolve(D, c);
        if (t < 0) continue;
        const fx = c.tries[t * 2], fy = c.tries[t * 2 + 1], tx = Math.floor(fx / 48), ty = Math.floor(fy / 48);
        if (tx < x0 || tx > x1 || ty < y0 || ty > y1) continue;
        decal_push(out, c.name, tx, ty, fx - tx * 48, fy - ty * 48, 1);
      }
    }
  }
}

// One decal onto a list: kind code, tile, the foot's pixel in the tile's 48 px frame (px 0: the entry has no pixel).
export function decal_push(out, kind, x, y, mx, my, px) {
  if (out.n >= out.cap) {
    out.lost++;
    return;
  }
  const i = out.n++;
  out.kind[i] = kind;
  out.x[i] = x;
  out.y[i] = y;
  out.mx[i] = mx;
  out.my[i] = my;
  out.px[i] = px;
}
