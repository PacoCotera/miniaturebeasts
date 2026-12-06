// Four of the six plain passes on a terrain window: the sea's banks, the pools, the bays and the pockets (reference gen7/place.mjs
// lines 286-373; docs/land-maker-port.md, job 5).
// The other two are in passes.mjs; the work record and the helpers in passes-work.mjs. Every pass changes the window in place, in the
// reference's order of tiles and with its counts of rounds.
// The reference's callbacks are taken as bytes, because none of them reads the window while a pass runs:
//   sea           (breakBanks)    a byte a tile: the wandering line's sea (shore7.mjs, a function of the world tile alone)
//   island, gate  (fillPockets)   island a byte a tile (the tile's cell is a region's swim island), gate a byte a tile or null
import { TV_DEEP, TV_WATER, TV_SAND, TV_GRASS, TV_CLIFF, TV_THICKET } from './terrain-k.mjs';
import { TV_SCRUB, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE } from './terrain-k.mjs';
import { R_N, R_FLAG, R_BIG, R_X0, R_X1, R_Y0, R_Y1, DX4, DY4, at, on_rim } from './passes-work.mjs';

// ---- the sea's banks ----

const BB_CONV = new Uint8Array(32);   // the plain ground water may take
const BB_WAT = new Uint8Array(32);    // water
for (const v of [TV_GRASS, TV_SAND, TV_LITTER, TV_DRY, TV_TURF, TV_SCRUB, TV_SCREE]) BB_CONV[v] = 1;
for (const v of [TV_WATER, TV_DEEP]) BB_WAT[v] = 1;

// The tile index of line position b on line a: lines are columns (vert) or rows.
function bb_idx(W, vert, a, b) {
  return vert ? b * W + a : a * W + b;
}

// Is position b of line a a bank of the sea: water on one side of the line and land on the other, with the sea's mask on either tile?
function bb_here(t, W, sea, vert, east, a, b) {
  const i = bb_idx(W, vert, a, b);
  const j = bb_idx(W, vert, a + 1, b);
  const wi = BB_WAT[t[i]] === 1;
  const wj = BB_WAT[t[j]] === 1;
  const edge = east ? wi && !wj : !wi && wj;
  return edge && (sea[i] !== 0 || sea[j] !== 0);
}

// A run of L tiles (L over 3) from b on line a: cut into stretches of 2 or 3, and every second stretch stands one tile out into the
// land. Returns whether a tile changed.
function bb_cut(t, W, vert, east, a, b, L) {
  const m = Math.ceil(L / 3);
  const base = Math.floor(L / m);
  const extra = L % m;
  let changed = false;
  let pos = b;
  for (let k = 0; k < m; k++) {
    const len = base + (k < extra ? 1 : 0);
    if (k % 2 === 1) {
      for (let q = pos; q < pos + len; q++) {
        const c = east ? bb_idx(W, vert, a + 1, q) : bb_idx(W, vert, a, q);
        if (BB_CONV[t[c]] === 1) { t[c] = TV_WATER; changed = true; }
      }
    }
    pos += len;
  }
  return changed;
}

// One line a, one direction: its runs of bank, each cut if longer than 3.
function bb_line(t, W, sea, vert, east, a, nB) {
  let changed = false;
  for (let b = 0; b < nB;) {
    if (!bb_here(t, W, sea, vert, east, a, b)) { b++; continue; }
    let e = b;
    while (e + 1 < nB && bb_here(t, W, sea, vert, east, a, e + 1)) e++;
    if (e - b + 1 > 3 && bb_cut(t, W, vert, east, a, b, e - b + 1)) changed = true;
    b = e + 1;
  }
  return changed;
}

function bb_axis(t, W, H, sea, vert) {
  const nA = vert ? W - 1 : H - 1;
  const nB = vert ? H : W;
  let changed = false;
  for (let a = 0; a < nA; a++) {
    if (bb_line(t, W, sea, vert, true, a, nB)) changed = true;
    if (bb_line(t, W, sea, vert, false, a, nB)) changed = true;
  }
  return changed;
}

// No bank of the sea runs straight for more than 3 tiles (rule 47a). Up to 4 rounds of the two axes, until a round changes nothing.
export function land_break_banks(t, W, H, sea) {
  for (let round = 0, changed = true; changed && round < 4; round++) {
    changed = bb_axis(t, W, H, sea, true);
    if (bb_axis(t, W, H, sea, false)) changed = true;
  }
}

// ---- the pools ----

// Is there a 3 x 3 block of water with its corner at (x, y)?
function dp_big(t, W, x, y) {
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) if (t[(y + dy) * W + x + dx] !== TV_WATER) return false;
  return true;
}

// Widens the box in r (R_X0.. R_Y1) to tile (x, y).
function box_add(r, x, y) {
  if (x < r[R_X0]) r[R_X0] = x;
  if (x > r[R_X1]) r[R_X1] = x;
  if (y < r[R_Y0]) r[R_Y0] = y;
  if (y > r[R_Y1]) r[R_Y1] = y;
}

// Takes tile c into the body's numbers: the rim, the box and the 3 x 3 block.
function dp_visit(t, W, H, c, r) {
  const x = c % W;
  const y = (c / W) | 0;
  if (on_rim(x, y, W, H)) r[R_FLAG] = 1;
  box_add(r, x, y);
  if (r[R_BIG] === 0 && x + 2 < W && y + 2 < H && dp_big(t, W, x, y)) r[R_BIG] = 1;
}

// Queues the unseen water beside tile c; returns the new queue length.
function dp_push(t, W, H, c, n, w) {
  const x = c % W;
  const y = (c / W) | 0;
  for (let d = 0; d < 4; d++) {
    const X = x + DX4[d];
    const Y = y + DY4[d];
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const m = Y * W + X;
    if (t[m] === TV_WATER && w.seen[m] === 0) { w.seen[m] = 1; w.q[n++] = m; }
  }
  return n;
}

// The body of water from tile s: its tiles in w.q, its numbers in w.r.
function dp_flood(t, W, H, s, w) {
  const r = w.r;
  r[R_FLAG] = 0; r[R_BIG] = 0; r[R_X0] = W; r[R_X1] = 0; r[R_Y0] = H; r[R_Y1] = 0;
  let n = 0;
  w.q[n++] = s;
  w.seen[s] = 1;
  for (let h = 0; h < n; h++) {
    dp_visit(t, W, H, w.q[h], r);
    n = dp_push(t, W, H, w.q[h], n, w);
  }
  r[R_N] = n;
}

// Pools smaller than 3 x 3 are dropped: a body of water with no 3 x 3 block of water in it becomes grass; a body that reaches the
// window's rim, or runs 12 tiles or more, is kept.
export function land_drop_pools(t, W, H, w) {
  w.seen.fill(0);
  const r = w.r;
  for (let s = 0; s < W * H; s++) {
    if (t[s] !== TV_WATER || w.seen[s] !== 0) continue;
    dp_flood(t, W, H, s, w);
    if (r[R_BIG] !== 0 || r[R_FLAG] !== 0 || r[R_X1] - r[R_X0] >= 12 || r[R_Y1] - r[R_Y0] >= 12) continue;
    for (let h = 0; h < r[R_N]; h++) t[w.q[h]] = TV_GRASS;
  }
}

// ---- the bays ----

// Erode along x: out = 1 where the next 3 tiles (clamped at the rim) are all val.
function sb_erode_x(m, val, W, H, out) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 1;
      for (let d = 0; d < 3; d++) if (m[y * W + Math.min(x + d, W - 1)] !== val) { r = 0; break; }
      out[y * W + x] = r;
    }
  }
}

// Erode along y: out = 1 where the next 3 tiles down (clamped at the rim) are all set.
function sb_erode_y(m, W, H, out) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 1;
      for (let d = 0; d < 3; d++) if (m[Math.min(y + d, H - 1) * W + x] === 0) { r = 0; break; }
      out[y * W + x] = r;
    }
  }
}

// Dilate along x: out = 1 where any of the 3 tiles to the left (clamped at the rim) is set.
function sb_dilate_x(m, W, H, out) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0;
      for (let d = 0; d < 3; d++) if (m[y * W + Math.max(x - d, 0)] !== 0) { r = 1; break; }
      out[y * W + x] = r;
    }
  }
}

// Dilate along y: out = 1 where any of the 3 tiles above (clamped at the rim) is set.
function sb_dilate_y(m, W, H, out) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0;
      for (let d = 0; d < 3; d++) if (m[Math.max(y - d, 0) * W + x] !== 0) { r = 1; break; }
      out[y * W + x] = r;
    }
  }
}

// Where a 3 x 3 square of val fits in the mask: an erosion then a dilation by a 3 x 3 square; the answer is w.opn.
function sb_open(W, H, val, w) {
  sb_erode_x(w.mask, val, W, H, w.tmp);
  sb_erode_y(w.tmp, W, H, w.ero);
  sb_dilate_x(w.ero, W, H, w.tmp);
  sb_dilate_y(w.tmp, W, H, w.opn);
}

// Smooths the edge of one terrain v: an opening then a closing with a 3 x 3 square on its mask. What is narrower than 3 tiles goes (it
// becomes grass);
// a gap of grass narrower than 3 in it fills with v. Other terrains are not touched. The window's rim is read as itself.
export function land_smooth_bays(t, W, H, v, w) {
  const n = W * H;
  for (let i = 0; i < n; i++) w.mask[i] = t[i] === v ? 1 : 0;
  sb_open(W, H, 1, w);
  for (let i = 0; i < n; i++) {
    if (w.mask[i] !== 0 && w.opn[i] === 0) { t[i] = TV_GRASS; w.mask[i] = 0; }
  }
  sb_open(W, H, 0, w);
  for (let i = 0; i < n; i++) {
    if (w.mask[i] === 0 && w.opn[i] === 0 && t[i] === TV_GRASS) t[i] = v;
  }
}

// ---- the pockets ----

function fp_solid(v) {
  return v === TV_WATER || v === TV_THICKET;
}

// Takes tile c into the body's numbers: whether the ground stays (rim, cliff, a gate, a swim island) and the box.
function fp_visit(t, W, H, c, island, gate, w) {
  const r = w.r;
  const x = c % W;
  const y = (c / W) | 0;
  if (on_rim(x, y, W, H) || t[c] === TV_CLIFF || (gate !== null && gate[c] !== 0)) r[R_FLAG] = 1;
  if (island[c] !== 0) r[R_FLAG] = 1;
  box_add(r, x, y);
}

function fp_push(t, W, H, c, n, w) {
  const x = c % W;
  const y = (c / W) | 0;
  for (let d = 0; d < 4; d++) {
    const X = x + DX4[d];
    const Y = y + DY4[d];
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const m = Y * W + X;
    if (!fp_solid(t[m]) && w.seen[m] === 0) { w.seen[m] = 1; w.q[n++] = m; }
  }
  return n;
}

// The body of walkable ground from tile s: its tiles in w.q, its numbers in w.r.
function fp_flood(t, W, H, s, island, gate, w) {
  const r = w.r;
  r[R_FLAG] = 0; r[R_X0] = W; r[R_X1] = 0; r[R_Y0] = H; r[R_Y1] = 0;
  let n = 0;
  w.q[n++] = s;
  w.seen[s] = 1;
  for (let h = 0; h < n; h++) {
    fp_visit(t, W, H, w.q[h], island, gate, w);
    n = fp_push(t, W, H, w.q[h], n, w);
  }
  r[R_N] = n;
}

// What rings the body: water or thicket, counted over the four neighbours (clamped at the rim) of every tile of it; water on a tie.
function fp_ring(t, W, H, w) {
  let water = 0;
  let thicket = 0;
  for (let h = 0; h < w.r[R_N]; h++) {
    const c = w.q[h];
    const x = c % W;
    const y = (c / W) | 0;
    for (let d = 0; d < 4; d++) {
      const v = at(t, W, H, x + DX4[d], y + DY4[d]);
      if (v === TV_WATER) water++;
      else if (v === TV_THICKET) thicket++;
    }
  }
  return water >= thicket ? TV_WATER : TV_THICKET;
}

// A bit of ground the walker cannot reach is filled with what rings it. A body that reaches the window's rim, holds cliff or a gate, is
// a region's swim island,
// or is large (over 80 tiles, 20 or more across) stays. Returns the tiles filled.
export function land_fill_pockets(t, W, H, island, gate, w) {
  w.seen.fill(0);
  const r = w.r;
  let changed = 0;
  for (let s = 0; s < W * H; s++) {
    if (w.seen[s] !== 0 || fp_solid(t[s])) continue;
    fp_flood(t, W, H, s, island, gate, w);
    if (r[R_FLAG] !== 0 || r[R_N] > 80 || r[R_X1] - r[R_X0] >= 20 || r[R_Y1] - r[R_Y0] >= 20) continue;
    const fill = fp_ring(t, W, H, w);
    for (let h = 0; h < r[R_N]; h++) t[w.q[h]] = fill;
    changed += r[R_N];
  }
  return changed;
}
