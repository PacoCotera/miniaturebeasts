// The walk on the raster, the game's own parts (gen7/levels.mjs:671-719; relief.mjs): raised with a low tile beside it blocks (the lip,
// the side's rim); a low
// tile under a raised one (the face) or beside one (the flank, and the cell beyond a face's end) blocks; water that is not a ford blocks;
// a way up's tiles walk.
// Components are found 4-connected; a component that reaches the window's edge or the coast belongs to more land than the window sees.
import { raster_lean_at } from './levels-raster-pat.mjs';

const FACE3 = 3; // the land rule's faceRows (land-rule.json, the piece table's too): the walk mirror has no rule at hand

// The tile at (x, y) with the coordinates held to the raster.
function at_clamped(R, W, H, x, y) {
  return R[(y < 0 ? 0 : y >= H ? H - 1 : y) * W + (x < 0 ? 0 : x >= W ? W - 1 : x)];
}

// A low tile is face when the first raised tile going up within the 3 rows under a south lip is not a way up's.
function rock_under(R, W, way, x, y) {
  for (let d = 1; d <= FACE3; d++) {
    if (y - d < 0) return false;
    const i = (y - d) * W + x;
    if (R[i]) return !way[i] && (d === 1 || !way[i + W]);
  }
  return false;
}

// The tile at i walks, clear of the raster's edge (the neighbours are read straight).
function walks_inner(R, W, way, wblock, i, x, y) {
  if (R[i]) return R[i + 1] && R[i - 1] && R[i + W] && R[i - W] ? 1 : 0;
  return R[i - 1] || R[i + 1] || wblock[i] || rock_under(R, W, way, x, y) ? 0 : 1;
}

function walks_edge(R, W, H, wblock, way, i, x, y) {
  const at = at_clamped;
  if (R[i]) return at(R, W, H, x + 1, y) && at(R, W, H, x - 1, y) && at(R, W, H, x, y + 1) && at(R, W, H, x, y - 1) ? 1 : 0;
  return wblock[i] || rock_under(R, W, way, x, y) || at_clamped(R, W, H, x - 1, y) || at_clamped(R, W, H, x + 1, y) ? 0 : 1;
}

// The cell beyond a south run's end: rows L - 2 .. L + 3 beside the lip are the end piece's (a lean has none).
function end_cells(wk, R, W, H, way, x, y) {
  for (let dx = -1; dx <= 1; dx += 2) {
    if (R[y * W + x + dx]) continue;
    for (let j = -2; j <= FACE3; j++) {
      const m = (y + j) * W + x + dx;
      if (y + j >= 0 && y + j < H && !R[m] && !way[m]) wk[m] = 0;
    }
  }
}

// wk gets 1 for a tile that walks. R the raster, way the way ups' tiles, wblock the water that blocks.
export function raster_walk_parts(wk, R, W, H, way, wblock) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) wk[y * W + x] = walks_at(R, W, H, way, wblock, x, y);
  }
  for (let y = 0; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (south_lip_end(R, W, H, x, y)) end_cells(wk, R, W, H, way, x, y);
    }
  }
}

function walks_at(R, W, H, way, wblock, x, y) {
  const i = y * W + x;
  if (way[i]) return 1;
  if (x > 0 && y > 0 && x < W - 1 && y < H - 1) return walks_inner(R, W, way, wblock, i, x, y);
  return walks_edge(R, W, H, wblock, way, i, x, y);
}

// A raised tile with a low tile under it that is not a lean: its south run may end beside it.
function south_lip_end(R, W, H, x, y) {
  if (!R[y * W + x] || R[(y + 1) * W + x]) return false;
  return !(y >= 1 && raster_lean_at(R, W, W * H, y * W + x));
}

// ---- the components of the walking tiles ----
// C: { lab, tiles, start, n, open, way, up, count } (raster_comps_new): lab the component of each tile (-1 none); component id holds the
// n[id] tiles tiles[start[id] ..],
// in the order the flood met them; open: a tile of it is on the window's edge or the coast (edge[i]); way: it holds a way up's tile; up
// is 0 (the reference's field).

export function raster_comps_new(maxn) {
  return {
    lab: new Int32Array(maxn),
    tiles: new Int32Array(maxn),
    start: new Int32Array(maxn + 1),
    n: new Int32Array(maxn),
    open: new Uint8Array(maxn),
    way: new Uint8Array(maxn),
    up: new Int32Array(maxn),
    count: 0,
  };
}

// The neighbour m of tile i joins the component id when it walks and is not labelled; returns the new end of the queue.
function join(C, wk, id, m, n) {
  if (wk[m] && C.lab[m] < 0) {
    C.lab[m] = id;
    C.tiles[n++] = m;
  }
  return n;
}

function flood_comp(C, wk, W, N, edge, way, s, id) {
  const base = C.start[id];
  let h = base;
  let n = base;
  C.tiles[n++] = s;
  C.lab[s] = id;
  C.open[id] = 0;
  C.way[id] = 0;
  while (h < n) {
    const i = C.tiles[h++];
    if (edge[i]) C.open[id] = 1;
    if (way[i]) C.way[id] = 1;
    if (i % W + 1 < W) n = join(C, wk, id, i + 1, n);
    if (i % W > 0) n = join(C, wk, id, i - 1, n);
    if (i + W < N) n = join(C, wk, id, i + W, n);
    if (i >= W) n = join(C, wk, id, i - W, n);
  }
  return n - base;
}

// The 4-connected components of the walking tiles; the neighbours are met east, west, south, north.
export function raster_components(C, wk, W, H, edge, way) {
  const N = W * H;
  C.lab.fill(-1, 0, N);
  C.count = 0;
  let end = 0;
  for (let s = 0; s < N; s++) {
    if (!wk[s] || C.lab[s] >= 0) continue;
    const id = C.count;
    C.start[id] = end;
    C.up[id] = 0;
    C.n[id] = flood_comp(C, wk, W, N, edge, way, s, id);
    end += C.n[id];
    C.count++;
    C.start[C.count] = end;
  }
}

// ---- the blob of tiles ----

// The 4-connected blob of tiles equal to v that holds the tiles tiles[0 .. nt) (ignoring held tiles), in S.q; returns its size, or -1
// (the reference's null) when it
// reaches the window's rim or holds a blocked tile (bad), grows past limit, or reaches past box ([x0, y0, x1, y1] in window tiles, or
// null).
// A blob that reaches past the box is left, as one that reaches the rim is, so the answer does not depend on where the window's rim falls.
export function raster_blob_of(S, r, W, H, tiles, nt, v, limit, bad, box) {
  S.seen.fill(0, 0, W * H);
  let n = 0;
  for (let k = 0; k < nt; k++) {
    const i = tiles[k];
    if (r[i] === v && !S.seen[i]) {
      S.seen[i] = 1;
      S.q[n++] = i;
    }
  }
  for (let h = 0; h < n; h++) {
    if (n > limit || blob_stops(S.q[h], W, H, bad, box)) return -1;
    n = blob_grow(S, r, W, S.q[h], v, n);
  }
  return n;
}

// The tile i holds a blocked tile, lies within 3 of the raster's rim, or lies outside the box.
function blob_stops(i, W, H, bad, box) {
  const x = i % W;
  const y = (i / W) | 0;
  if ((bad && bad[i]) || x < 3 || y < 3 || x >= W - 3 || y >= H - 3) return true;
  return box ? outside_box(box, x, y) : false;
}

function outside_box(box, x, y) {
  return x < box[0] || y < box[1] || x > box[2] || y > box[3];
}

// The neighbours of tile i (east, west, south, north) that are v and not met join the queue.
function blob_grow(S, r, W, i, v, n) {
  for (let d = 0; d < 4; d++) {
    const m = d === 0 ? i + 1 : d === 1 ? i - 1 : d === 2 ? i + W : i - W;
    if (!S.seen[m] && r[m] === v) {
      S.seen[m] = 1;
      S.q[n++] = m;
    }
  }
  return n;
}
