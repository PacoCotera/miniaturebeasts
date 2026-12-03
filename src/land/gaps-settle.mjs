// What the gaps leave to settle (reference gen7/place.mjs lines 562-590: the last half of cutThicketGaps; docs/land-maker-port.md, job
// 5b): a gap's thicket edge may run straight for GAP_RUN tiles, and every gap tile sits in a 2 x 2 block of grass. Both are decided from
// the tiles' own place in the window, in scan order, so two windows agree. Also on a call that cuts no new gap: the settling between
// rounds may have grown thicket against an earlier gap's edge.
// The record K (gates.mjs) holds t, gate and gaps (1 on a gap tile); K.w.q holds the notches of a round, and K.cut and K.best_cut the
// tiles of a block (land_settle_arrays).
import { TV_GRASS, TV_THICKET } from './terrain-k.mjs';
import { GAP_RUN, GAP_NOTCH_ROUNDS } from './gates-k.mjs';
import { gap_cuttable } from './gaps-path.mjs';

const DX4 = Int8Array.of(1, -1, 0, 0);
const DY4 = Int8Array.of(0, 0, 1, -1);
const NOTCH_AT = Int8Array.of(0, -1, 1);   // from the middle of a run: the middle, then the tile before it, then the one after
const CORNER_X = Int8Array.of(-1, 0, -1, 0);   // the 2 x 2 blocks a tile can be in, by their first tile
const CORNER_Y = Int8Array.of(-1, -1, 0, 0);

export function land_settle_arrays(K) {
  K.cut = new Int32Array(4);
  K.best_cut = new Int32Array(4);
}

function in_window(K, a, b) {
  return a >= 0 && b >= 0 && a < K.W && b < K.H;
}

// Is (a, b) a gap tile with thicket beside it on the side (ex, ey)?
function edge_at(K, a, b, ex, ey) {
  return in_window(K, a, b) && K.gaps[b * K.W + a] === 1 && in_window(K, a + ex, b + ey) && K.t[(b + ey) * K.W + a + ex] === TV_THICKET;
}

// A straight run of gap tiles with thicket across them on the side d, from (x, y) along the side: a notch is cut into the thicket at its
// middle (or beside it, where that tile may not be cut). Returns the notches' new count in K.w.q.
function notch_run(K, x, y, d, count) {
  const ex = DX4[d];
  const ey = DY4[d];
  const ax = Math.abs(ey);   // the run goes along x where the thicket is above or below, along y where it is beside
  const ay = Math.abs(ex);
  let n = 0;
  while (edge_at(K, x + ax * n, y + ay * n, ex, ey)) n++;
  if (n <= GAP_RUN) return count;
  for (let o = 0; o < NOTCH_AT.length; o++) {
    const k = (n >> 1) + NOTCH_AT[o];
    const i = (y + ay * k + ey) * K.W + x + ax * k + ex;
    if (gap_cuttable(K, i)) {
      K.w.q[count++] = i;
      break;
    }
  }
  return count;
}

// The notches of a round into K.w.q, for the four sides of a gap's thicket; returns how many. The window is not changed.
function notch_scan(K) {
  let count = 0;
  for (let d = 0; d < 4; d++) {
    const ex = DX4[d];
    const ey = DY4[d];
    const ax = Math.abs(ey);
    const ay = Math.abs(ex);
    for (let y = 0; y < K.H; y++) {
      for (let x = 0; x < K.W; x++) {
        if (edge_at(K, x, y, ex, ey) && !edge_at(K, x - ax, y - ay, ex, ey)) count = notch_run(K, x, y, d, count);
      }
    }
  }
  return count;
}

function grass_at(K, a, b) {
  return in_window(K, a, b) && K.t[b * K.W + a] === TV_GRASS;
}

// Is the tile in a 2 x 2 block of grass?
function in_block(K, x, y) {
  for (let c = 0; c < 4; c++) {
    const bx = x + CORNER_X[c];
    const by = y + CORNER_Y[c];
    if (grass_at(K, bx, by) && grass_at(K, bx + 1, by) && grass_at(K, bx, by + 1) && grass_at(K, bx + 1, by + 1)) return true;
  }
  return false;
}

// The thicket tiles to cut into K.cut to make the block at (bx, by) all grass; their count, -1 where the block leaves the window or
// holds a tile that may not be cut.
function block_cut(K, bx, by) {
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const a = bx + (i & 1);
    const b = by + (i >> 1);
    if (!in_window(K, a, b)) return -1;
    const k = b * K.W + a;
    if (K.t[k] === TV_GRASS) continue;
    if (!gap_cuttable(K, k)) return -1;
    K.cut[n++] = k;
  }
  return n;
}

function mark_gap(K, k) {
  K.t[k] = TV_GRASS;
  K.gate[k] = 1;
  K.gaps[k] = 1;
}

// A lone gap tile is widened into the block that needs the fewest thicket tiles cut (the first of the four by position on a tie), or,
// where the thicket does not allow one, given back to thicket.
function fix_lone(K, x, y) {
  let best = -1;
  for (let c = 0; c < 4; c++) {
    const n = block_cut(K, x + CORNER_X[c], y + CORNER_Y[c]);
    if (n < 0 || (best >= 0 && n >= best)) continue;
    best = n;
    for (let j = 0; j < n; j++) K.best_cut[j] = K.cut[j];
  }
  if (best < 0) {
    K.t[y * K.W + x] = TV_THICKET;
    K.gaps[y * K.W + x] = 0;
    return;
  }
  for (let j = 0; j < best; j++) mark_gap(K, K.best_cut[j]);
}

// Every gap tile left in no block of grass, in scan order; returns how many.
function settle_lone(K) {
  let fixed = 0;
  for (let y = 0; y < K.H; y++) {
    for (let x = 0; x < K.W; x++) {
      const i = y * K.W + x;
      if (K.gaps[i] !== 1 || K.t[i] !== TV_GRASS || in_block(K, x, y)) continue;
      fix_lone(K, x, y);
      fixed++;
    }
  }
  return fixed;
}

// Up to GAP_NOTCH_ROUNDS rounds of notches then lone tiles, until a round changes nothing.
export function land_settle_gaps(K) {
  for (let round = 0; round < GAP_NOTCH_ROUNDS; round++) {
    const notches = notch_scan(K);
    for (let i = 0; i < notches; i++) mark_gap(K, K.w.q[i]);
    if (settle_lone(K) === 0 && notches === 0) break;
  }
}
