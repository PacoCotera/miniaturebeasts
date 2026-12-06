// The raster's pattern passes (gen7/levels.mjs:296-383): the lean test, P4 (no diagonal pinch), P5 (no lone one-tile face), P6 (foot room
// under every
// south lip), repeated until nothing changes, and P3 (small hills and hollows). A raster is W x H bytes, 1 raised and 0 low, tile (x, y)
// at y * W + x.
// The reference's lean test and its `from` shortcut read r.length: here a raster is a scratch array that may be longer than W * H, so n =
// W * H is given.
// Per-tile flags: each pass has a flag per tile and a flag per row of the tiles that read an edited tile (S.d4 .. S.f6); a tile whose
// reads are
// unchanged and that was left alone is left alone again, so a later round looks only at the marked tiles and is the round that looks at
// every tile.

const ROUNDS = 8;
const SMALL = 100;
const NB4X = [1, -1, 0, 0];
const NB4Y = [0, 0, 1, -1];

// The foot room: the faceRows rock rows, the foot row and one walkable row more.
export function raster_foot_room(fr) {
  return fr + 2;
}

// Whether the raster at a tile's column carries a side wall's lone south lip: the lean test.
// A side wall that moves one column in toward the raised land going south leaves one south lip tile alone in its row (x, y): the wall
// above it runs
// down its outer side and the wall below runs down the next column in. i = y * W + x is clear of the rim (rows y - 1 .. y + 4, columns x
// - 1 .. x + 1 read).
function lean_side(r, W, i, d) {
  if (r[i + d] || r[i + d - W] || !r[i - d]) return false;
  for (let k = 1; k <= 4; k++) if (!r[i - d + k * W]) return false;
  for (let k = 2; k <= 4; k++) if (!r[i - k * d + W] || !r[i - k * d + 2 * W]) return false;
  return true;
}

// n is W * H.
export function raster_lean_at(r, W, n, i) {
  if (i < W || i + 4 * W + 4 >= n || i < 4 || r[i] !== 1 || r[i + W] !== 0 || r[i - W] !== 1 || r[i + 2 * W]) return false;
  return lean_side(r, W, i, -1) || lean_side(r, W, i, 1);
}

// Tiles that read the edited tile (ex, ey) are marked: P4 reads x .. x + 1, y .. y + 1; P5 x - 1 .. x + 1, y - 1 .. y + 4; P6 its column,
// y .. y + fRoom, and
// x - 1 .. x + 1, y - 1 .. y + 4.
function mark(S, W, H, ex, ey) {
  const x0 = Math.max(0, ex - 1);
  const x1 = Math.min(W - 1, ex + 1);
  const y1 = Math.min(H - 1, ey + 1);
  mark_rect(S.f4, S.d4, W, Math.max(0, ey - 1), ey, x0, ex);
  mark_rect(S.f5, S.d5, W, Math.max(0, ey - 4), y1, x0, x1);
  mark_rect(S.f6, S.d6, W, Math.max(0, ey - S.froom), y1, x0, x1);
}

// The rows y0 .. y1 are flagged and the tiles x0 .. x1 of them.
function mark_rect(rows, tiles, W, y0, y1, x0, x1) {
  for (let y = y0; y <= y1; y++) {
    rows[y] = 1;
    for (let x = x0; x <= x1; x++) tiles[y * W + x] = 1;
  }
}

function t4(S, r, W, H, x, y) {
  const i = y * W + x;
  const a = r[i];
  const b = r[i + 1];
  if (a !== r[i + W + 1] || b !== r[i + W] || a === b) return 0;
  if (!a) {
    r[i] = 1;
    r[i + W + 1] = 1;
    mark(S, W, H, x, y);
    mark(S, W, H, x + 1, y + 1);
  } else {
    r[i + 1] = 1;
    r[i + W] = 1;
    mark(S, W, H, x + 1, y);
    mark(S, W, H, x, y + 1);
  }
  return 1;
}

// A raised tile at a with a low tile at b.
function pair10(r, a, b) {
  return r[a] === 1 && r[b] === 0;
}

function t5(S, r, W, H, x, y) {
  const i = y * W + x;
  if (r[i] !== 1 || r[i + W] !== 0) return 0;
  if (pair10(r, i - 1, i - 1 + W) || pair10(r, i + 1, i + 1 + W)) return 0;
  if (pair10(r, i - 1 - W, i - 1) || pair10(r, i + 1 - W, i + 1)) return 0;
  if (pair10(r, i - 1 + W, i - 1 + 2 * W) || pair10(r, i + 1 + W, i + 1 + 2 * W)) return 0;
  if (raster_lean_at(r, W, W * H, i)) return 0;
  r[i + W] = 1;
  mark(S, W, H, x, y + 1);
  return 1;
}

function t6(S, r, W, H, x, y) {
  const i = y * W + x;
  if (r[i] !== 1 || r[i + W] !== 0) return 0;
  if (x > 0 && x + 1 < W && y > 0 && raster_lean_at(r, W, W * H, i)) return 0;
  for (let k = 2; k <= S.froom; k++) {
    if (!r[i + k * W]) continue;
    for (let j = 1; j < k; j++) {
      r[i + j * W] = 1;
      mark(S, W, H, x, y + j);
    }
    return 1;
  }
  return 0;
}

// The first round (no `from`): P4, P5, P6 over every tile.
function round_all(S, r, W, H) {
  let changed = 0;
  for (let y = 0; y + 1 < H; y++) for (let x = 0; x + 1 < W; x++) changed += t4(S, r, W, H, x, y);
  for (let y = 1; y + 2 < H; y++) for (let x = 1; x + 1 < W; x++) changed += t5(S, r, W, H, x, y);
  for (let y = 0; y + S.froom < H; y++) for (let x = 0; x < W; x++) changed += t6(S, r, W, H, x, y);
  return changed;
}

// A later round: only the marked tiles, each pass over the rows whose flag is set.
function round_marked(S, r, W, H) {
  let changed = marked_pass(S, r, W, H, 4, S.f4, S.d4, [0, H - 1, 0, W - 1]);
  changed += marked_pass(S, r, W, H, 5, S.f5, S.d5, [1, H - 2, 1, W - 1]);
  return changed + marked_pass(S, r, W, H, 6, S.f6, S.d6, [0, H - S.froom, 0, W]);
}

function apply_pass(S, r, W, H, which, x, y) {
  return which === 4 ? t4(S, r, W, H, x, y) : which === 5 ? t5(S, r, W, H, x, y) : t6(S, r, W, H, x, y);
}

// The pass `which` (4, 5 or 6) over the tiles x0 .. x1 - 1 of the rows y0 .. y1 - 1 (box = [y0, y1, x0, x1]) whose flags are set; a flag
// is cleared when its tile is looked at.
function marked_pass(S, r, W, H, which, rows, tiles, box) {
  let changed = 0;
  for (let y = box[0]; y < box[1]; y++) {
    if (!rows[y]) continue;
    rows[y] = 0;
    for (let x = box[2]; x < box[3]; x++) {
      if (!tiles[y * W + x]) continue;
      tiles[y * W + x] = 0;
      changed += apply_pass(S, r, W, H, which, x, y);
    }
  }
  return changed;
}

// P4, P5, P6 on r0 until nothing changes (at most 8 rounds); out gets the raster. `from`: a raster known to be a fixed point of the three
// passes except at the
// held tiles lk (the last result, relocked): the first round too looks only at the tiles that read a tile of r0 that differs from it, or
// a held tile.
// Returns 1 when the last round made no edit (a fixed point), 0 when the 8-round limit ended it.
export function raster_fix_patterns(S, out, r0, W, H, faceRows, from, lk) {
  const n = W * H;
  S.froom = raster_foot_room(faceRows);
  out.set(r0.subarray(0, n));
  S.d4.fill(0, 0, n);
  S.d5.fill(0, 0, n);
  S.d6.fill(0, 0, n);
  S.f4.fill(0, 0, H);
  S.f5.fill(0, 0, H);
  S.f6.fill(0, 0, H);
  if (from) {
    for (let i = 0; i < n; i++) if (out[i] !== from[i] || (lk && lk[i])) mark(S, W, H, i % W, (i / W) | 0);
  }
  for (let round = 0; round < ROUNDS; round++) {
    const changed = round === 0 && !from ? round_all(S, out, W, H) : round_marked(S, out, W, H);
    if (!changed) return 1;
  }
  return 0;
}

// The tiles of the run of equal tiles through s are in S.q[0 .. n): returns n; S.edge says whether the run reaches the raster's rim.
function flood(S, R, W, H, s, v) {
  let n = 0;
  S.edge = 0;
  S.q[n++] = s;
  S.seen[s] = 1;
  for (let k = 0; k < n; k++) {
    const c = S.q[k];
    const x = c % W;
    const y = (c / W) | 0;
    if (on_rim(x, y, W, H)) S.edge = 1;
    for (let d = 0; d < 4; d++) {
      const m = flood_next(S, R, W, H, x, y, d, v);
      if (m < 0) continue;
      S.seen[m] = 1;
      S.q[n++] = m;
    }
  }
  return n;
}

function on_rim(x, y, W, H) {
  return x === 0 || y === 0 || x === W - 1 || y === H - 1;
}

// The neighbour of (x, y) in the direction d that joins the run of tiles equal to v, or -1.
function flood_next(S, R, W, H, x, y, d, v) {
  const a = x + NB4X[d];
  const b = y + NB4Y[d];
  if (a < 0 || b < 0 || a >= W || b >= H) return -1;
  const m = b * W + a;
  return !S.seen[m] && R[m] === v ? m : -1;
}

// P3: a hill or hollow under 100 tiles that does not reach the raster's rim takes the level of what rings it. In place.
export function raster_drop_small(S, R, W, H) {
  S.seen.fill(0, 0, W * H);
  for (let s = 0; s < W * H; s++) {
    if (S.seen[s]) continue;
    const v = R[s];
    const n = flood(S, R, W, H, s, v);
    if (n < SMALL && !S.edge) for (let k = 0; k < n; k++) R[S.q[k]] = 1 - v;
  }
}

// The held tiles (1 = raised, 2 = low) keep their level. In place.
export function raster_relock(r, lk, n) {
  if (!lk) return;
  for (let i = 0; i < n; i++) if (lk[i]) r[i] = lk[i] === 1 ? 1 : 0;
}

// Whether the tile has a south lip: raised, with a low tile under it; the raster's rim is read as itself.
export function raster_has_lip(r, W, H, x, y) {
  const xx = x < 0 ? 0 : x >= W ? W - 1 : x;
  const ya = y < 0 ? 0 : y >= H ? H - 1 : y;
  const yb = y + 1 < 0 ? 0 : y + 1 >= H ? H - 1 : y + 1;
  return r[ya * W + xx] === 1 && r[yb * W + xx] === 0;
}
