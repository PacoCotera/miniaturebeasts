// The seeds of the clusters (the reference's decor.mjs seedsIn and owner): one seed per world block per family per biome, jittered
// inside the block, kept when a hash, the grove noise and the biome at the
// seed's own position allow it. The seeds of a coarse cell (CS x CS tiles) are made when asked and kept in a cache of fixed slots (a
// slot holds the last cell that hashed to it; it never changes an answer).
// A tile belongs to the cluster of the nearest seed of its family within its reach (a Voronoi cell); `inner` asks for a tile at least
// `bisector` from every other seed's claim.
import { num_hypot } from './num.mjs';
import { simplex_at } from './simplex.mjs';
import { H, U, TAG, CS, DISP, FAM_N, FAM_TREES, K_TREE_BROAD, K_TREE_AUTUMN, in_map } from './decor-k.mjs';

const SLOTS = 1024;
const CAP = 48;

// The seed tables of one family.
export function seeds_make() {
  const f64 = () => new Float64Array(SLOTS * CAP), i32 = () => new Int32Array(SLOTS * CAP);
  return { cx: new Int32Array(SLOTS).fill(0x7fffffff), cy: new Int32Array(SLOTS), n: new Int32Array(SLOTS), lost: 0, x: i32(), y: i32(),
      size: i32(), b: i32(), kind: i32(), rmax: f64(), rmax2: f64(), rmaxW2: f64(), k: f64(), h: f64() };
}

// A seed record to copy one into (the owner's answer, a cluster's own seed).
export function seed_new() {
  return { x: 0, y: 0, size: 0, b: 0, kind: -1, rmax: 0, rmax2: 0, rmaxW2: 0, k: 0, h: 0 };
}

export function seed_copy(to, S, j) {
  to.x = S.x[j];
  to.y = S.y[j];
  to.size = S.size[j];
  to.b = S.b[j];
  to.kind = S.kind[j];
  to.rmax = S.rmax[j];
  to.rmax2 = S.rmax2[j];
  to.rmaxW2 = S.rmaxW2[j];
  to.k = S.k[j];
  to.h = S.h[j];
}

export function seed_clone(to, from) {
  to.x = from.x;
  to.y = from.y;
  to.size = from.size;
  to.b = from.b;
  to.kind = from.kind;
  to.rmax = from.rmax;
  to.rmax2 = from.rmax2;
  to.rmaxW2 = from.rmaxW2;
  to.k = from.k;
  to.h = from.h;
}

function used_at(D, fi, b, x, y) {
  const i = b * FAM_N + fi;
  return Math.min(1, Math.max(0, D.R.used[i] * (1 + D.R.gv.swing * simplex_at(D.nG, x, y))));
}

// The seed of block (bx, by) of biome b for the family, when it lies in the coarse cell (cx, cy) and passes the hash, the noise and the
// biome: into slot place j; 1 when kept.
function seed_try(D, fi, b, bx, by, cx, cy, S, j) {
  const R = D.R, L = D.L, seed = D.seed, i = b * FAM_N + fi, B = R.B[i], m = B >> 2;
  const h = H(seed, TAG.SEED + fi, bx, by, b), px = bx * B + m + ((h >>> 8) % (B - 2 * m)), py = by * B + m + ((h >>> 16) % (B - 2 * m));
  if (Math.floor(px / CS) !== cx || Math.floor(py / CS) !== cy || !in_map(L, px, py)) return 0;
  if (U(seed, TAG.USE + fi, bx, by, b) >= used_at(D, fi, b, px, py)) return 0;
  if (L.biome(L.rec, px + (H(seed, TAG.JIT + fi, bx, by, b) % 13) - 6, py + (H(seed, TAG.JIT + fi + 10, bx, by,
      b) % 13) - 6) !== b) return 0;
  const lo = R.lo[i], hi = R.hi[i], size = lo + (H(seed, TAG.SIZE + fi, bx, by, b) % (hi - lo + 1)), rmax = R.gv.base + R.gv.per * size;
  S.x[j] = px;
  S.y[j] = py;
  S.size[j] = size;
  S.b[j] = b;
  S.kind[j] = fi === FAM_TREES ? (U(seed, TAG.KIND, bx, by, b) < R.broad[b] ? K_TREE_BROAD : K_TREE_AUTUMN) : -1;
  S.rmax[j] = rmax;
  S.rmax2[j] = rmax * rmax;
  S.rmaxW2[j] = (rmax + DISP) * (rmax + DISP);
  S.k[j] = (fi * 16 + b) * 1e9 + by * 40000 + bx;
  S.h[j] = h;
  return 1;
}

function seeds_fill(D, fi, cx, cy, slot) {
  const S = D.seeds[fi], R = D.R, x0 = cx * CS, y0 = cy * CS;
  let n = 0;
  for (let b = 0; b < R.biomeN; b++) {
    const i = b * FAM_N + fi;
    if (!R.has[i]) continue;
    const B = R.B[i];
    for (let by = Math.floor(y0 / B); by <= Math.floor((y0 + CS - 1) / B); by++) {
      for (let bx = Math.floor(x0 / B); bx <= Math.floor((x0 + CS - 1) / B); bx++) {
        if (n >= CAP) {
          S.lost++;
          continue;
        }
        n += seed_try(D, fi, b, bx, by, cx, cy, S, slot * CAP + n);
      }
    }
  }
  S.n[slot] = n;
}

// The slot of the seeds of the coarse cell (cx, cy) of the family: its seeds are S.x[slot * CAP + i] for i below S.n[slot]. Valid until
// the next call that asks another cell of the family.
export function seeds_in(D, fi, cx, cy) {
  const S = D.seeds[fi], h = Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663), slot = (h ^ (h >>> 15)) & (SLOTS - 1);
  if (S.cx[slot] === cx && S.cy[slot] === cy) return slot;
  seeds_fill(D, fi, cx, cy, slot);
  S.cx[slot] = cx;
  S.cy[slot] = cy;
  return slot;
}

// How many seeds the coarse cell holds.
export function seeds_count(D, fi, cx, cy) {
  return D.seeds[fi].n[seeds_in(D, fi, cx, cy)];
}

// The i-th seed of the coarse cell copied into the record `rec` (the cell is asked again each time: the cache may have given its slot
// to another cell since).
export function seed_at(D, fi, cx, cy, i, rec) {
  seed_copy(rec, D.seeds[fi], seeds_in(D, fi, cx, cy) * CAP + i);
}

// The nearest seed of the family to the tile, into the family's owner record D.own[fi]; 1 when it is within its reach (wide: its reach
// and DISP more).
function nearest(D, fi, x, y, wide) {
  const cx = Math.floor(x / CS), cy = Math.floor(y / CS), O = D.own[fi];
  let bd = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sl = seeds_in(D, fi, cx + dx, cy + dy), S = D.seeds[fi];
      for (let i = 0; i < S.n[sl]; i++) {
        const j = sl * CAP + i, d = (S.x[j] - x) * (S.x[j] - x) + (S.y[j] - y) * (S.y[j] - y);
        if (d < bd || (d === bd && S.k[j] < O.k)) {
          seed_copy(O, S, j);
          bd = d;
        }
      }
    }
  }
  return bd !== Infinity && !(bd > (wide ? O.rmaxW2 : O.rmax2)) ? bd : -1;
}

// Is the tile at least `bisector` from the claim of every seed but the nearest one (the owner O, at squared distance bd)?
function inner_ok(D, fi, x, y, bd) {
  const cx = Math.floor(x / CS), cy = Math.floor(y / CS), O = D.own[fi];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sl = seeds_in(D, fi, cx + dx, cy + dy), S = D.seeds[fi];
      for (let i = 0; i < S.n[sl]; i++) {
        const j = sl * CAP + i;
        if (S.k[j] === O.k) continue;
        const d = (S.x[j] - x) * (S.x[j] - x) + (S.y[j] - y) * (S.y[j] - y), len = num_hypot(S.x[j] - O.x, S.y[j] - O.y);
        if ((d - bd) / (2 * len) < D.R.gv.bisector) return false;
      }
    }
  }
  return true;
}

// The seed whose claim the tile lies in: 1 and the seed in D.own[fi], or 0. inner: only when the tile is at least `bisector` from every
// other seed's claim, so two tiles beside each other never belong
// to two clusters.
export function owner(D, fi, x, y, inner, wide) {
  D.own[fi].k = Infinity;
  const bd = nearest(D, fi, x, y, wide);
  if (bd < 0) return 0;
  return inner && !inner_ok(D, fi, x, y, bd) ? 0 : 1;
}

// Is the tile claimed by the seed whose key is k?
export function owner_is(D, fi, x, y, inner, wide, k) {
  return owner(D, fi, x, y, inner, wide) === 1 && D.own[fi].k === k;
}
