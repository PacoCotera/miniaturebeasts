// The decals of a rectangle besides the meadow scatter (the reference's decor.mjs decalsIn): the biome grounds' flat pieces, wholly
// inside their tile and never meeting a prop's picture; the turf's rocks, which lie
// as a loose cluster (of any three rocks within 8 tiles whose feet lie on one line the one with the highest hash is left out); pebbles
// on sand and scree; lily pads on open water. A prop always wins:
// no decal meets a prop's picture (meadow.noOverlap).
// Doubles: the rocks' distances (a hypot, num_hypot) and the line gap.
import { num_hypot } from './num.mjs';
import { H, U, TAG, TERR, K_PEBBLE, K_LILY, in_map } from './decor-k.mjs';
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
      row: { fx: new Float64Array(3), fy: new Float64Array(3) } };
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

// Is the tile's heather drawn (decor-k.mjs HEATHER_ODDS: open turf of the biomes that name it)?
function heather_here(dc, tx, ty) {
  const odds = dc.R.heather[biome_row(dc, tx, ty)];
  return odds > 0 && U(dc.seed, TAG.HEATH, tx, ty, 0) < odds && heather_ground(dc, tx, ty);
}

// The kind of the tile's heather (the decal or its mirror), or -1.
function heather_kind(dc, tx, ty) {
  const kind = dc.R.heatherBase + (H(dc.seed, TAG.HEATH_KIND, tx, ty, 0) & 1);
  return heather_here(dc, tx, ty) && dc.R.decals.has[kind] ? kind : -1;
}

// A heather piece inside its tile (a pixel's margin), unless it would meet a prop's picture.
function heather_put(dc, kind, tx, ty, out) {
  const rs = dc.R, wd = rs.decals.w[kind], ht = rs.decals.h[kind], ax = rs.decals.ax[kind], ay = rs.decals.ay[kind];
  const mx = ax + 1 + (H(dc.seed, TAG.HEATH_X, tx, ty, 0) % Math.max(1, 46 - wd + 1));
  const my = ay + 1 + (H(dc.seed, TAG.HEATH_Y, tx, ty, 0) % Math.max(1, 46 - ht + 1));
  if (rs.md.noOverlap && walls_hit(dc.sc.walls, tx * 48 + mx - ax, ty * 48 + my - ay, wd, ht)) return;
  decal_push(out, kind, tx, ty, mx, my, 1);
}

// Heather on the open turf of the rectangle, a flat piece a tile.
export function heather_decals(dc, x0, y0, x1, y1, out) {
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const kind = in_map(dc.L, tx, ty) ? heather_kind(dc, tx, ty) : -1;
      if (kind >= 0) heather_put(dc, kind, tx, ty, out);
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
