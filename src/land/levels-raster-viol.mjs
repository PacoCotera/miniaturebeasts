// The local checks of an edit (gen7/levels.mjs:470-496): the shapes land-measure counts (lone face, pinch, square corner, 1-tile sliver,
// foot room) at one tile.
// Clear of the raster's edge every tile read lies inside it and the checks are read straight off the array; at the edge the slower
// reading counts what lies
// outside the raster as low. The two readings are the reference's and are kept as two paths.
import { raster_lean_at, raster_foot_room } from './levels-raster-pat.mjs';

// 1 when the tile has no 2 x 2 block of its own level in the four blocks that hold it.
export function raster_no_block(r, W, i, v) {
  if (three(r, i - 1, i - W, i - W - 1, v)) return 0;
  if (three(r, i - W, i + 1, i - W + 1, v)) return 0;
  if (three(r, i - 1, i + W, i + W - 1, v)) return 0;
  if (three(r, i + 1, i + W, i + W + 1, v)) return 0;
  return 1;
}

// The three tiles a, b, c all have the level v (a 2 x 2 block holds them with the tile itself).
function three(r, a, b, c, v) {
  return r[a] === v && r[b] === v && r[c] === v;
}

// A raised tile at a with a low tile at b.
function pair10(r, a, b) {
  return r[a] === 1 && r[b] === 0;
}

// 1 when the lip tile i has a lip tile beside it or a lip-like corner diagonally round it.
function lip_neighbour(r, W, i) {
  if (pair10(r, i - 1, i - 1 + W) || pair10(r, i + 1, i + 1 + W)) return 1;
  if (pair10(r, i - W - 1, i - 1) || pair10(r, i - W + 1, i + 1)) return 1;
  return pair10(r, i + W - 1, i + 2 * W - 1) || pair10(r, i + W + 1, i + 2 * W + 1) ? 1 : 0;
}

function foot_short(r, W, i, fr) {
  for (let k = 2; k <= raster_foot_room(fr); k++) if (r[i + k * W]) return 1;
  return 0;
}

// The shape checks at a tile clear of the raster's edge.
function viol_inner(r, W, H, x, y, fr) {
  const i = y * W + x;
  const v = r[i];
  let n = raster_no_block(r, W, i, v);
  const c = v * 8 + r[i + 1] * 4 + r[i + W] * 2 + r[i + W + 1];
  if (c === 6 || c === 9) n++;
  if (v !== 1 || r[i + W] !== 0) return n;
  const lean = raster_lean_at(r, W, W * H, i);
  if (!lean && !lip_neighbour(r, W, i)) n++;
  if (!lean) n += foot_short(r, W, i, fr);
  return n;
}

// The tile at (a, b) with what lies outside the raster counted as low.
export function raster_rd0(r, W, H, a, b) {
  return a < 0 || b < 0 || a >= W || b >= H ? 0 : r[b * W + a];
}

function lip0(r, W, H, a, b) {
  return raster_rd0(r, W, H, a, b) === 1 && raster_rd0(r, W, H, a, b + 1) === 0;
}

// The 2 x 2 block whose first tile is (a, b) is all v.
function block_at(r, W, H, a, b, v) {
  const rd = raster_rd0;
  return rd(r, W, H, a, b) === v && rd(r, W, H, a + 1, b) === v && rd(r, W, H, a, b + 1) === v && rd(r, W, H, a + 1, b + 1) === v;
}

function block0(r, W, H, x, y) {
  const v = raster_rd0(r, W, H, x, y);
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      const a = x + ox;
      const b = y + oy;
      if (block_at(r, W, H, a, b, v)) return 1;
    }
  }
  return 0;
}

function lone0(r, W, H, x, y) {
  if (lip0(r, W, H, x - 1, y) || lip0(r, W, H, x + 1, y)) return 0;
  return lip0(r, W, H, x - 1, y - 1) || lip0(r, W, H, x + 1, y - 1) || lip0(r, W, H, x - 1, y + 1) || lip0(r, W, H, x + 1, y + 1) ? 0 : 1;
}

// The shape checks at a tile at the raster's edge.
function viol_edge(r, W, H, x, y, fr) {
  let n = block0(r, W, H, x, y) ? 0 : 1;
  const rd = raster_rd0;
  const c = rd(r, W, H, x, y) * 8 + rd(r, W, H, x + 1, y) * 4 + rd(r, W, H, x, y + 1) * 2 + rd(r, W, H, x + 1, y + 1);
  if (c === 6 || c === 9) n++;
  if (!lip0(r, W, H, x, y)) return n;
  n += lone0(r, W, H, x, y);
  for (let k = 2; k <= raster_foot_room(fr); k++) {
    if (raster_rd0(r, W, H, x, y + k)) {
      n++;
      break;
    }
  }
  return n;
}

// The number of shape checks that fail at the tile (x, y); fr is the rule's faceRows.
export function raster_viol_at(r, W, H, x, y, fr) {
  if (x >= 1 && y >= 2 && x < W - 1 && y + raster_foot_room(fr) < H) return viol_inner(r, W, H, x, y, fr);
  return viol_edge(r, W, H, x, y, fr);
}

// The checks over the box (x0, y0, x1, y1) grown by what an edit in it can change: a column of 3 each side, footRoom rows above, 3 below;
// clear of the rim.
export function raster_viol_box(r, W, H, x0, y0, x1, y1, fr) {
  let n = 0;
  const ya = Math.max(1, y0 - raster_foot_room(fr));
  const yb = Math.min(H - 2, y1 + 3);
  const xb = Math.min(W - 2, x1 + 3);
  for (let y = ya; y <= yb; y++) {
    for (let x = Math.max(1, x0 - 3); x <= xb; x++) n += raster_viol_at(r, W, H, x, y, fr);
  }
  return n;
}
