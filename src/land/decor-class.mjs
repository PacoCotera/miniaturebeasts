// The tile classes of the world for the decor (the reference's decor.mjs `flags`, `plain`, the lip, flank and foot, the way ups): what
// is solid, what is a trail, what is a lip, and which tiles are plain ground.
// The cliff's parts are relief.mjs's `part_at`, the one function that names them. The reference hands it the world as readers;
// relief.mjs reads a window of raised cells, so here the window of the asked
// tile is filled from the world's reader: the parts of a cell read raised cells one column either side and rows up to faceRows + 2
// above and 3 below, and the way ups near it.
// A tile's answers are kept in caches of fixed slots (decor-cache.mjs), which never change an answer.
import { PART, part_at } from './relief.mjs';
import { TERR, in_map } from './decor-k.mjs';
import { cache_new, cache_get, cache_put, MISS } from './decor-cache.mjs';

const CACHE_BITS = 18;
const WUS_CAP = 8;   // the way ups one window holds: the most a tile has near it on the 48 seeds and the stress seeds 62 and 173 is 5

// The window record and the caches of a decor D: R the rules record (faceRows), L the land record. The way ups of the window are
// WUS_CAP rectangles made once (the unused ones empty), `wusOver` counting the way ups that found no room.
export function class_make(L, R) {
  const M = R.faceRows + 3, lw = 2 * M + 1;
  const wus = [];
  for (let i = 0; i < WUS_CAP; i++) wus.push({ x: 0, y: 0, w: 0, h: 0 });
  const A = { w: 1, h: 1, m: M, L: { m: M, w: lw, raised: new Uint8Array(lw * lw) }, lw, terrain: null, cliffV: -1, wus,
      faceRows: R.faceRows, cache: null, cw: 0, ch: 0 };
  return { M, lw, A, wusOver: 0, partC: cache_new(CACHE_BITS, false), flagsC: cache_new(CACHE_BITS, false),
      plainC: cache_new(CACHE_BITS, false),
      near: { n: 0, x: new Int32Array(64), y: new Int32Array(64), w: new Int32Array(64), h: new Int32Array(64) } };
}

// The window of the world round (x, y), as relief.mjs reads it: the cell (x, y) is the window's (0, 0).
function window_fill(D, x, y) {
  const C = D.cls, L = D.L, raised = C.A.L.raised, wus = C.A.wus;
  for (let j = -C.M; j <= C.M; j++) {
    for (let i = -1; i <= 1; i++) raised[(j + C.M) * C.lw + i + C.M] = L.t(L.rec, x + i, y + j) === TERR.CLIFF ? 1 : 0;
  }
  const n = L.ways(L.rec, x, y, C.near);
  C.wusOver += Math.max(0, n - WUS_CAP);
  for (let i = 0; i < WUS_CAP; i++) {
    const r = wus[i], kept = i < n;
    r.x = kept ? C.near.x[i] - x : 0;
    r.y = kept ? C.near.y[i] - y : 0;
    r.w = kept ? C.near.w[i] : 0;
    r.h = kept ? C.near.h[i] : 0;
  }
}

// The part of the raised land a world tile is (relief.mjs PART).
export function part_world(D, x, y) {
  const hit = cache_get(D.cls.partC, x, y);
  if (hit !== MISS) return hit;
  window_fill(D, x, y);
  const p = part_at(D.cls.A, 0, 0);
  cache_put(D.cls.partC, x, y, p);
  return p;
}

// The ring and the face (the lip cells): they keep the "one clear tile beside a lip" rule's rows free.
export function is_lip(D, x, y) {
  const p = part_world(D, x, y);
  return p === PART.RING || p === PART.FACE;
}

export function is_flank(D, x, y) {
  return part_world(D, x, y) === PART.FLANK;
}

// The rows under a face: the rock rows and the foot row: nothing is laid there.
export function is_foot(D, x, y) {
  const p = part_world(D, x, y);
  return p === PART.FOOT || p === PART.FACE || p === PART.FLANK;
}

// The extent test: no cell under what stands (family fi's left, right, up and down of its foot) is a ring, face, flank or way-up cell.
export function extent_clear_world(D, x, y, fi) {
  const e = D.R.ext, b = fi * 4;
  for (let dy = -e[b + 2]; dy <= e[b + 3]; dy++) {
    for (let dx = -e[b]; dx <= e[b + 1]; dx++) {
      const p = part_world(D, x + dx, y + dy);
      if (p === PART.RING || p === PART.FACE || p === PART.FLANK || p === PART.WAY) return false;
    }
  }
  return true;
}

function solid_terrain(t) {
  return t === TERR.WATER || t === TERR.DEEP || t === TERR.THICKET || t === TERR.FORD || t === TERR.BRIDGE;
}

// The tile's class: 1 solid (water, thicket, the cliff's ring, face and flank), 2 trail, 4 lip. Outside the map: solid.
export function flags_of(D, x, y) {
  if (!in_map(D.L, x, y)) return 1;
  const hit = cache_get(D.cls.flagsC, x, y);
  if (hit !== MISS) return hit;
  const t = D.L.t(D.L.rec, x, y), lip = is_lip(D, x, y);
  const f = (solid_terrain(t) || lip || is_flank(D, x, y) ? 1 : 0) | (t === TERR.PATH || (t === TERR.CLIFF &&
      D.L.g(D.L.rec, x, y) === TERR.PATHTOP) ? 2 : 0) | (lip ? 4 : 0);
  cache_put(D.cls.flagsC, x, y, f);
  return f;
}

export function lip_of(D, x, y) {
  return (flags_of(D, x, y) & 4) !== 0;
}

// Does any of the 3 x 3 round the tile carry the class bit?
export function near9(D, x, y, bit) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (flags_of(D, x + dx, y + dy) & bit) return true;
  return false;
}

// A raised tile is told by its top, so a plain tile has one ground under it.
function kind_at(D, x, y) {
  const t = D.L.t(D.L.rec, x, y);
  return t === TERR.CLIFF ? 100 + D.L.g(D.L.rec, x, y) : t;
}

// A plain tile: it and its neighbours (R.clear tiles round) are one terrain, so no edge, shore or lip is drawn on it or beside it.
export function plain_of(D, x, y) {
  const hit = cache_get(D.cls.plainC, x, y);
  if (hit !== MISS) return hit === 1;
  const t = kind_at(D, x, y), C = D.R.clear;
  let ok = true;
  for (let dy = -C; dy <= C && ok; dy++) for (let dx = -C; dx <= C; dx++) if (kind_at(D, x + dx, y + dy) !== t) { ok = false; break; }
  cache_put(D.cls.plainC, x, y, ok ? 1 : 0);
  return ok;
}

// ---- the way ups: the cells under them (the lip does not block there) and the zone kept clear round them ----
export function way_cell(D, x, y) {
  const W = D.near, n = D.L.ways(D.L.rec, x, y, W);
  for (let i = 0; i < n; i++) if (x >= W.x[i] && x < W.x[i] + W.w[i] && y >= W.y[i] && y < W.y[i] + W.h[i]) return true;
  return false;
}

export function way_zone(D, x, y) {
  const W = D.near, Z = D.R.way, n = D.L.ways(D.L.rec, x, y, W);
  for (let i = 0; i < n; i++) {
    if (x >= W.x[i] - Z.left && x <= W.x[i] + W.w[i] - 1 + Z.right && y >= W.y[i] - Z.up && y <= W.y[i] + W.h[i] - 1 + Z.down) return true;
  }
  return false;
}
