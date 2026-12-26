// The decals of a rectangle besides the meadow scatter (the reference's decor.mjs decalsIn): the biome grounds' flat pieces, wholly
// inside their tile and never meeting a prop's picture; the turf's rocks, which lie
// as a loose cluster (of any three rocks within 8 tiles whose feet lie on one line the one with the highest hash is left out); pebbles
// on sand and scree; lily pads on open water. A prop always wins:
// no decal meets a prop's picture (meadow.noOverlap).
// Doubles: the rocks' distances (a hypot, num_hypot) and the line gap.
import { num_hypot } from './num.mjs';
import { H, U, TAG, TERR, K_PEBBLE, K_LILY, in_map } from './decor-k.mjs';
import { HEATHER_COL_PX, HEATHER_ROW_PX, HEATHER_DRIFT_MIN, HEATHER_DRIFT_MAX } from './decor-k.mjs';
import { lip_of, is_foot, is_flank } from './decor-class.mjs';
import { ground_at } from './decor-ground.mjs';
import { decal_push } from './decor-scatter.mjs';
import { cache_new, cache_get, cache_put, MISS } from './decor-cache.mjs';

const ROW_SPAN = 8;
const NEAR_CAP = (2 * ROW_SPAN + 1) * (2 * ROW_SPAN + 1);
const ENTRY_KINDS = 8;

export function decals_make() {
  return { rowC: cache_new(12, false), nx: new Int32Array(NEAR_CAP), ny: new Int32Array(NEAR_CAP), nfx: new Int32Array(NEAR_CAP),
      nfy: new Int32Array(NEAR_CAP), nh: new Float64Array(NEAR_CAP), n: 0, foot: { x: 0, y: 0 },
      row: { fx: new Float64Array(3), fy: new Float64Array(3) }, drift: { count: 0, at: new Float64Array(9), down: new Float64Array(9), reach2: new Float64Array(9) } };
}

// The decal kind a ground entry picks for the tile.
function entry_kind(D, e, x, y) {
  return D.R.eKind[e * ENTRY_KINDS + (H(D.seed, TAG.GROUND + 2, x, y, 0) % D.R.eKindN[e])];
}

// The foot pixel (in the world's 48 px frame) of the ground piece of the tile into D.dec.foot; 0 when the kind has no sprite.
function piece_foot(D, e, x, y) {
  const R = D.R, kind = entry_kind(D, e, x, y);
  if (!R.decals.has[kind]) return 0;
  const w = R.decals.w[kind], h = R.decals.h[kind];
  D.dec.foot.x = x * 48 + R.decals.ax[kind] + 1 + (H(D.seed, TAG.GROUND + 3, x, y, 0) % Math.max(1, 46 - w + 1));
  D.dec.foot.y = y * 48 + R.decals.ay[kind] + 1 + (H(D.seed, TAG.GROUND + 4, x, y, 0) % Math.max(1, 46 - h + 1));
  return 1;
}

// The turf rocks within 8 tiles of (x, y), the tile itself left out: into D.dec.n and its arrays.
function rocks_near(D, x, y) {
  const C = D.dec, R = D.R;
  C.n = 0;
  for (let b = y - ROW_SPAN; b <= y + ROW_SPAN; b++) {
    for (let a = x - ROW_SPAN; a <= x + ROW_SPAN; a++) {
      const e = ground_at(D, a, b);
      if (e < 0 || R.eProp[e] || !R.eRock[e] || !piece_foot(D, e, a, b) || (a === x && b === y)) continue;
      C.nx[C.n] = a;
      C.ny[C.n] = b;
      C.nfx[C.n] = C.foot.x;
      C.nfy[C.n] = C.foot.y;
      C.nh[C.n] = H(D.seed, TAG.GROUND + 5, a, b, 0);
      C.n++;
    }
  }
}

// The distance of the point (rx, ry) from the line through (px, py) and (qx, qy).
function line_gap(px, py, qx, qy, rx, ry) {
  const dx = rx - px, dy = ry - py, len = num_hypot(dx, dy) || 1;
  return Math.abs(dx * (qy - py) - dy * (qx - px)) / len;
}

// The distance between the feet u and v of P.
function foot_dist(P, u, v) {
  return num_hypot(P.fx[u] - P.fx[v], P.fy[u] - P.fy[v]);
}

// Of the rocks a, b, c: the two farthest apart are the ends, the third the middle: the gap of the middle from the line through the
// ends. P holds the three feet (x, y) and the hashes.
function row_gap(P) {
  const ab = foot_dist(P, 0, 1), ac = foot_dist(P, 0, 2), bc = foot_dist(P, 1, 2);
  if (ab >= ac && ab >= bc) return line_gap(P.fx[0], P.fy[0], P.fx[2], P.fy[2], P.fx[1], P.fy[1]);
  if (ac >= bc) return line_gap(P.fx[0], P.fy[0], P.fx[1], P.fy[1], P.fx[2], P.fy[2]);
  return line_gap(P.fx[1], P.fy[1], P.fx[0], P.fy[0], P.fx[2], P.fy[2]);
}

// Is the rock at (x, y) one of three on a line, and the one with the highest hash? A rock's fate depends only on rocks within 8 tiles,
// so a cell and its neighbour agree.
function in_row(D, x, y, e) {
  const hit = cache_get(D.dec.rowC, x, y);
  if (hit !== MISS) return hit === 1;
  const C = D.dec, P = C.row, mine = H(D.seed, TAG.GROUND + 5, x, y, 0);
  piece_foot(D, e, x, y);
  P.fx[0] = C.foot.x;
  P.fy[0] = C.foot.y;
  rocks_near(D, x, y);
  let gone = false;
  for (let i = 0; i < C.n && !gone; i++) {
    for (let j = i + 1; j < C.n && !gone; j++) {
      if (Math.max(Math.abs(C.nx[i] - C.nx[j]), Math.abs(C.ny[i] - C.ny[j])) > ROW_SPAN) continue;
      P.fx[1] = C.nfx[i];
      P.fy[1] = C.nfy[i];
      P.fx[2] = C.nfx[j];
      P.fy[2] = C.nfy[j];
      if (row_gap(P) < 8 && Math.max(mine, C.nh[i], C.nh[j]) === mine) gone = true;
    }
  }
  cache_put(D.dec.rowC, x, y, gone ? 1 : 0);
  return gone;
}

function walls_hit(W, x, y, w, h) {
  for (let i = 0; i < W.n; i++) if (x < W.x[i] + W.w[i] && W.x[i] < x + w && y < W.y[i] + W.h[i] && W.y[i] < y + h) return true;
  return false;
}

// The ground decor of the rectangle: a flat piece in its tile, wholly inside it (a pixel's margin), never meeting a prop's picture.
export function ground_decals(D, x0, y0, x1, y1, out) {
  const R = D.R, W = D.sc.walls;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const e = ground_at(D, x, y);
      if (e < 0 || R.eProp[e]) continue;
      const kind = entry_kind(D, e, x, y);
      if (!R.decals.has[kind] || (R.decalRock[kind] && in_row(D, x, y, e))) continue;
      piece_foot(D, e, x, y);
      const mx = D.dec.foot.x - x * 48, my = D.dec.foot.y - y * 48;
      if (R.md.noOverlap &&
          walls_hit(W, x * 48 + mx - R.decals.ax[kind], y * 48 + my - R.decals.ay[kind], R.decals.w[kind], R.decals.h[kind])) continue;
      decal_push(out, kind, x, y, mx, my, 1);
    }
  }
}

function occ_has(O, x, y) {
  return x >= O.x0 && y >= O.y0 && x < O.x0 + O.w && y < O.y0 + O.h && O.bits[(y - O.y0) * O.w + x - O.x0] === 1;
}

// A water tile whose padClear tiles round are all water.
function open_water(D, x, y) {
  const c = D.R.padClear;
  for (let dy = -c; dy <= c; dy++) for (let dx = -c; dx <= c; dx++) if (D.L.t(D.L.rec, x + dx, y + dy) !== TERR.WATER) return false;
  return true;
}

// The biome row of a tile (the mixed row for a biome the table does not hold).
export function biome_row(D, x, y) {
  const b = D.L.biome(D.L.rec, x, y);
  return b >= 0 && b < D.R.biomeN ? b : D.R.mixed;
}

// A sand or scree tile no prop holds and no cliff's lip, face rows or flank covers.
function pebble_ground(D, x, y, t) {
  return (t === TERR.SAND || t === TERR.SCREE) && !occ_has(D.sc.occ, x, y) && !lip_of(D, x, y) && !is_foot(D, x, y) && !is_flank(D, x, y);
}

function pebble_kind(D, x, y) {
  return U(D.seed, TAG.PEB, x, y, 0) < D.R.pebbles[biome_row(D, x, y)] ? K_PEBBLE + (H(D.seed, TAG.PEB + 1, x, y, 0) % 3) : -1;
}

// About one pad in four carries the flower (the signed variant).
function pad_kind(D, x, y) {
  const pr = D.R.pads[biome_row(D, x, y)];
  if (!(pr && U(D.seed, TAG.PAD, x, y, 0) < pr && open_water(D, x, y))) return -1;
  return K_LILY + (U(D.seed, TAG.PAD + 1, x, y, 0) < 0.25 ? 1 : 0);
}

// The kind of the tile's pebble or lily pad, or -1: pebbles on sand and scree off the lip rows, lily pads on open water.
function pebble_or_pad(D, x, y) {
  const t = D.L.g(D.L.rec, x, y);
  if (pebble_ground(D, x, y, t)) return pebble_kind(D, x, y);
  return t === TERR.WATER ? pad_kind(D, x, y) : -1;
}

// A turf tile no prop holds and no cliff's lip, face rows or flank covers: where heather may stand (never a path, rock or water).
function heather_ground(dc, tx, ty) {
  const open = !occ_has(dc.sc.occ, tx, ty) && !lip_of(dc, tx, ty);
  return open && dc.L.g(dc.L.rec, tx, ty) === TERR.TURF && !is_foot(dc, tx, ty) && !is_flank(dc, tx, ty);
}

// ---- heather: drifts of a lattice of clumps (the art desk's signed spacing: 10 px across, 6 down, odd rows 5 px over, 2 px of jitter) ----

// The drifts of the 3 x 3 squares of tiles round the tile (tx, ty) that are there, into dc.dec.drift (count of them: centre at, down in world pixels
// and the square of the radius that holds 6 to 30 clumps); `odds` is the share of squares that carry a drift.
function drifts_near(dc, tx, ty, odds) {
  const dr = dc.dec.drift, span = HEATHER_DRIFT_MAX - HEATHER_DRIFT_MIN;
  dr.count = 0;
  for (let cy = ty - 1; cy <= ty + 1; cy++) {
    for (let cx = tx - 1; cx <= tx + 1; cx++) {
      if (!(U(dc.seed, TAG.HEATH, cx, cy, 1) < odds)) continue;
      dr.at[dr.count] = (cx + U(dc.seed, TAG.HEATH_DX, cx, cy, 0)) * 48;
      dr.down[dr.count] = (cy + U(dc.seed, TAG.HEATH_DY, cx, cy, 0)) * 48;
      dr.reach2[dr.count++] = (HEATHER_DRIFT_MIN + span * U(dc.seed, TAG.HEATH_DR, cx, cy, 0)) * HEATHER_ROW_PX * HEATHER_COL_PX / Math.PI;
    }
  }
}

// Is the clump at (px, py) under one of those drifts (a node at a drift's edge is kept when `edge_kept`)?
function node_in_drift(dc, px, py, edge_kept) {
  const dr = dc.dec.drift;
  for (let drift = 0; drift < dr.count; drift++) {
    const dist2 = (px - dr.at[drift]) * (px - dr.at[drift]) + (py - dr.down[drift]) * (py - dr.down[drift]);
    if (dist2 < dr.reach2[drift] && (dist2 < 0.5 * dr.reach2[drift] || edge_kept)) return true;
  }
  return false;
}

// Are all the tiles of the rectangle (in pixels) open heather turf?
function heather_tiles_open(dc, left, top, right, bottom) {
  for (let ty = Math.floor(top / 48); ty <= Math.floor(bottom / 48); ty++) {
    for (let tx = Math.floor(left / 48); tx <= Math.floor(right / 48); tx++) {
      if (!in_map(dc.L, tx, ty) || !heather_ground(dc, tx, ty)) return false;
    }
  }
  return true;
}

// Is the whole picture of a clump with its foot at (px, py) on open heather turf, and clear of a prop's picture?
function heather_fits(dc, kind, px, py) {
  const rs = dc.R, left = px - rs.decals.ax[kind], top = py - rs.decals.ay[kind];
  const wide = rs.decals.w[kind], high = rs.decals.h[kind];
  if (!heather_tiles_open(dc, left, top, left + wide - 1, top + high - 1)) return false;
  return !(rs.md.noOverlap && walls_hit(dc.sc.walls, left, top, wide, high));
}

// The cover of the tile's biome when heather may stand on the tile, else 0.
function heather_cover(dc, tx, ty) {
  const cover = in_map(dc.L, tx, ty) ? dc.R.heather[biome_row(dc, tx, ty)] : 0;
  return cover > 0 && heather_ground(dc, tx, ty) ? cover : 0;
}

// Heather drifts on the open turf of the rectangle: a clump at each lattice node under a drift, whose picture lies wholly on open turf; the
// clump belongs to the tile of its foot. A biome's cover (HEATHER_COVER) sets how many squares carry a drift.
export function heather_decals(dc, x0, y0, x1, y1, out) {
  const area = HEATHER_ROW_PX * HEATHER_COL_PX * (HEATHER_DRIFT_MIN + HEATHER_DRIFT_MAX) / 2;
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const cover = heather_cover(dc, tx, ty);
      if (cover === 0) continue;
      drifts_near(dc, tx, ty, cover * 48 * 48 / area);
      if (dc.dec.drift.count > 0) heather_tile(dc, tx, ty, out);
    }
  }
}

// The clumps of the tile: the lattice nodes whose feet lie in it and that are under a drift.
function heather_tile(dc, tx, ty, out) {
  const kinds = dc.R.heatherKinds, seed = dc.seed;
  for (let row = Math.ceil((ty * 48 - 4) / HEATHER_ROW_PX); row * HEATHER_ROW_PX + 4 < ty * 48 + 48; row++) {
    const shift = (row & 1) * (HEATHER_COL_PX / 2) + HEATHER_COL_PX / 2;
    for (let col = Math.ceil((tx * 48 - shift) / HEATHER_COL_PX); col * HEATHER_COL_PX + shift < tx * 48 + 48; col++) {
      const px = col * HEATHER_COL_PX + shift + (H(seed, TAG.HEATH_X, col, row, 0) % 5) - 2;
      const py = row * HEATHER_ROW_PX + 4 + (H(seed, TAG.HEATH_Y, col, row, 0) % 5) - 2;
      if (Math.floor(px / 48) !== tx || Math.floor(py / 48) !== ty || !node_in_drift(dc, px, py, U(seed, TAG.HEATH_EDGE, col, row, 0) < 0.6)) continue;
      const kind = kinds[H(seed, TAG.HEATH_KIND, col, row, 0) % kinds.length];
      if (heather_fits(dc, kind, px, py)) decal_push(out, kind, tx, ty, px - tx * 48, py - ty * 48, 1);
    }
  }
}

// Pebbles on sand and scree, lily pads on open water: a decal with no foot pixel of its own (the pixel is the tile's own).
export function pebbles_pads(D, x0, y0, x1, y1, out) {
  const R = D.R;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!in_map(D.L, x, y)) continue;
      const kind = pebble_or_pad(D, x, y);
      if (kind < 0) continue;
      if (R.md.noOverlap && R.decals.has[kind] &&
          walls_hit(D.sc.walls, x * 48 + 24 - R.decals.ax[kind], y * 48 + 47 - R.decals.ay[kind], R.decals.w[kind],
          R.decals.h[kind])) continue;
      decal_push(out, kind, x, y, 0, 0, 0);
    }
  }
}
