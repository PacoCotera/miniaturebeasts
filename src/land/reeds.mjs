// The reed beds (the reference's gen7/reeds.mjs reedClumps): where the reed sprites stand along a stretch of shore. Whole numbers and
// the reference's shares; no clock, no random.
//   Land is grass or sand; the shore is a land tile with a shallow-water side. Positions are native sprite pixels (16 to a tile).
//   Shore clumps: for every land tile of the stretch and each side that touches water, walk the edge from 0..3 px and set a clump every
// 8..12 px, so neighbours overlap; the base is jittered along the edge by
//   -2..+2 px and ragged by 0..4 px across it. Four looks (shares in the rules), mirrored at random. Water clumps: 3..5 per stretch,
// only on SHALLOW water tiles within two tiles of land, the second tile out first.
// land: the land record (the terrain reader), seed: the realm seed (the clump's hash is the decor's REEDB tag), R: the decor rules
// (R.re, R.lookUpTo), out: a clump list { n, cap, lost, sprite, mirror, x, y, water }.
// A sprite is a number: the shore looks in the rules' order, then water-1 and water-2 (R.re.looksN and one more); the baker has the words.
import { num_sort } from './num.mjs';
import { U, TAG, TERR } from './decor-k.mjs';

const SIDE_X = [0, 0, -1, 1];
const SIDE_Y = [-1, 1, 0, 0];

function is_land(L, x, y) {
  const t = L.t(L.rec, x, y);
  return t === TERR.GRASS || t === TERR.SAND;
}

function int_of(v, n) {
  return Math.min(n - 1, Math.floor(v * n));
}

function hash_of(seed, x, y, z) {
  return U(seed, TAG.REEDB, x, y, z);
}

function look_of(R, pick) {
  for (let i = 0; i < R.re.looksN; i++) if (pick < R.lookUpTo[i]) return i;
  return R.re.looksN - 1;
}

function clump_push(out, sprite, mirror, x, y, water) {
  if (out.n >= out.cap) {
    out.lost++;
    return;
  }
  const i = out.n++;
  out.sprite[i] = sprite;
  out.mirror[i] = mirror ? 1 : 0;
  out.x[i] = x;
  out.y[i] = y;
  out.water[i] = water ? 1 : 0;
}

// The clumps along one side (si) of the land tile (tx, ty) that touches water.
function shore_side(seed, R, tx, ty, si, out) {
  const re = R.re, dx = SIDE_X[si], dy = SIDE_Y[si], vertical = dy !== 0;
  let t = int_of(hash_of(seed, tx, ty, 1 + si), re.startSteps), k = 0;
  while (t < 16) {
    const z = 20 + si * 40 + k * 6, jit = int_of(hash_of(seed, tx, ty, z + 1), 2 * re.jitter + 1) - re.jitter,
        rag = int_of(hash_of(seed, tx, ty, z + 2), re.rag + 1);
    const pick = hash_of(seed, tx, ty, z + 3), mirror = hash_of(seed, tx, ty, z + 4) < 0.5;
    const x = vertical ? tx * 16 + t + jit : tx * 16 + 8 + 3 * dx + (rag - re.rag / 2) * dx;
    const y = vertical ? ty * 16 + 14 + 3 * dy + rag : ty * 16 + t + 4 + jit;
    clump_push(out, look_of(R, pick), mirror, x, y, false);
    t += re.spMin + int_of(hash_of(seed, tx, ty, z + 5), re.spSpread);
    k++;
  }
}

// The distance (1 .. within) of the nearest land tile in the diamond round a water tile, or 0.
function land_distance(L, tx, ty, within) {
  for (let r = 1; r <= within; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) === r && is_land(L, tx + dx, ty + dy)) return r;
    }
  }
  return 0;
}

// Order of the water candidates: the lower rank first, then the row, then the column.
function cmp_cand(a, b, C) {
  const d = C.rank[a] - C.rank[b];
  if (d !== 0) return d < 0 ? -1 : 1;
  if (C.ty[a] !== C.ty[b]) return C.ty[a] - C.ty[b];
  return C.tx[a] - C.tx[b];
}

function water_candidates(L, seed, R, x0, y0, x1, y1) {
  const area = (x1 - x0 + 1) * (y1 - y0 + 1), C = { n: 0, tx: new Int32Array(area), ty: new Int32Array(area),
      rank: new Float64Array(area) }, W = R.re.within;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (L.t(L.rec, tx, ty) !== TERR.WATER) continue;
      const d = land_distance(L, tx, ty, W);
      if (!d) continue;
      C.tx[C.n] = tx;
      C.ty[C.n] = ty;
      C.rank[C.n] = hash_of(seed, tx, ty, 300) + 0.5 * (W - d);
      C.n++;
    }
  }
  return C;
}

// The reed clumps of the stretch of tiles x0 .. x1, y0 .. y1 (inclusive) onto the list `out`.
export function reed_clumps(L, seed, R, x0, y0, x1, y1, out) {
  const re = R.re;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!is_land(L, tx, ty)) continue;
      for (let si = 0; si < 4; si++) if (L.t(L.rec, tx + SIDE_X[si], ty + SIDE_Y[si]) === TERR.WATER) shore_side(seed, R, tx, ty, si, out);
    }
  }
  const C = water_candidates(L, seed, R, x0, y0, x1, y1), idx = new Int32Array(C.n), tmp = new Int32Array(C.n);
  for (let i = 0; i < C.n; i++) idx[i] = i;
  num_sort(idx, C.n, cmp_cand, C, tmp);
  const n = re.countMin + int_of(hash_of(seed, x0, y0, 301), re.countMax - re.countMin + 1);
  for (let i = 0; i < n && i < C.n; i++) {
    const tx = C.tx[idx[i]], ty = C.ty[idx[i]];
    clump_push(out, re.looksN + (hash_of(seed, tx, ty, 302) < 0.5 ? 0 : 1), hash_of(seed, tx, ty, 303) < 0.5,
        tx * 16 + 8 + int_of(hash_of(seed, tx, ty, 304), 5) - 2, ty * 16 + 12 + int_of(hash_of(seed, tx, ty, 305), 5) - 2, true);
  }
}
