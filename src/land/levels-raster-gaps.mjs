// The walk's blocking tiles and the one-wide gaps between them (gen7/levels.mjs:498-571). A tile that walks with a blocking tile on both
// sides (east and
// west, or north and south) is a gap a place border cannot cross (it needs two). The parts are relief.mjs's: a raised tile with a low one
// beside it is the
// ring, the low tile under a raised one the face, a low tile beside a raised one or in an end piece's rows the flank; the rest walks.
// Each gap is closed by the first edit, in a fixed order, that leaves fewer gaps round it and no more failing shape checks: one tile
// flipped (the nearest
// first, raised first), or the low run beside it (a bay's tip) raised.
import { CW, CH } from './levels-k.mjs';
import { raster_lean_at } from './levels-raster-pat.mjs';
import { raster_viol_box, raster_rd0 as rd } from './levels-raster-viol.mjs';

const FACE3 = 3; // the land rule's faceRows (the piece table's too): the walk mirror has no rule at hand
const GAP_ROUNDS = 16;
const REACH = 6;
const SET_LEN = 6;
const RUN_MAX = 5;

// The rows of an end piece under the south lip beside (x, y) at row L: whether they block the tile.
function end_blocks(r, W, y, li, L) {
  let k = 0;
  while (k < 3 && !r[li - k * W]) k++;
  return end_rows(y, L, k);
}

// A low tile beside a south lip in the rows of an end piece (a lean has no end piece, relief.mjs endAt); clear of the raster's edge.
function end_piece(r, W, H, x, y) {
  for (let L = y + 2; L >= y - FACE3; L--) {
    const li = L * W + x;
    if (r[li]) continue;
    for (let d = -1; d <= 1; d += 2) {
      const xi = li + d;
      if (!r[xi] || r[xi + W] || raster_lean_at(r, W, W * H, xi)) continue;
      if (end_blocks(r, W, y, li, L)) return true;
    }
  }
  return false;
}

// A raised tile blocks unless all four tiles beside it are raised.
function edge_solid(r, W, H, x, y) {
  return !(rd(r, W, H, x + 1, y) && rd(r, W, H, x - 1, y) && rd(r, W, H, x, y + 1) && rd(r, W, H, x, y - 1));
}

// A low tile blocks when raised land is beside it or in the 3 rows over it (the rows under a south lip are rock), read at the raster's
// edge.
function edge_rock(r, W, H, x, y) {
  if (rd(r, W, H, x, y - 1) || rd(r, W, H, x, y - 2) || rd(r, W, H, x, y - 3)) return true;
  return rd(r, W, H, x - 1, y) || rd(r, W, H, x + 1, y);
}

// The south lip at (xl, L) beside the low tile (x, y) has an end piece that blocks it, read at the raster's edge.
function edge_end_at(r, W, H, x, y, L, xl) {
  if (!rd(r, W, H, xl, L) || rd(r, W, H, xl, L + 1)) return false;
  if (edge_lean(r, W, H, xl, L)) return false;
  let k = 0;
  while (k < 3 && !rd(r, W, H, x, L - k)) k++;
  return end_rows(y, L, k);
}

// The lip tile (xl, L) is a lean (a lean has no end piece, relief.mjs endAt); the test reads only inside the raster.
function edge_lean(r, W, H, xl, L) {
  return xl >= 1 && xl < W - 1 && L >= 1 && raster_lean_at(r, W, W * H, L * W + xl);
}

// The end piece's rows: from L - 2 (3 or more low above the lip's row), L - 1 (2) or L (fewer) down to L + 3.
function end_rows(y, L, k) {
  return y >= (k >= 3 ? L - 2 : k === 2 ? L - 1 : L) && y <= L + FACE3;
}

// Whether the tile (x, y) blocks the walk, read at the raster's edge: what lies outside counts as low.
export function raster_blocked_edge(r, W, H, x, y) {
  if (rd(r, W, H, x, y)) return edge_solid(r, W, H, x, y);
  if (edge_rock(r, W, H, x, y)) return true;
  for (let L = y + 2; L >= y - FACE3; L--) {
    if (rd(r, W, H, x, L)) continue;
    for (let xl = x - 1; xl <= x + 1; xl += 2) if (edge_end_at(r, W, H, x, y, L, xl)) return true;
  }
  return false;
}

function inner_zone(x, y, W, H) {
  return x >= 2 && y >= 5 && x < W - 2 && y < H - 4;
}

function rock_in(r, i, W) {
  if (r[i - W] || r[i - 2 * W] || r[i - 3 * W]) return true;
  return r[i - 1] || r[i + 1];
}

// Whether the tile blocks the walk (relief.mjs's parts): clear of the raster's edge straight on the array, else the edge reading.
export function raster_blocked_at(r, W, H, x, y) {
  if (!inner_zone(x, y, W, H)) return raster_blocked_edge(r, W, H, x, y);
  const i = y * W + x;
  if (r[i]) return !(r[i + 1] && r[i - 1] && r[i + W] && r[i - W]);
  if (rock_in(r, i, W)) return true;
  return end_piece(r, W, H, x, y);
}

// Each tile of the box grown by a ring is asked once: GB gets 1 for a blocking tile, in rows of bw.
function ask_ring(S, r, W, H, xa, xb, ya, yb, bw) {
  for (let y = ya - 1; y <= yb + 1; y++) {
    for (let x = xa - 1; x <= xb + 1; x++) S.gb[(y - ya + 1) * bw + x - xa + 1] = raster_blocked_at(r, W, H, x, y) ? 1 : 0;
  }
}

// The tiles inside the ring that walk with a blocking tile on both sides (east and west, or north and south).
function count_gaps(GB, bw, nx, ny) {
  let n = 0;
  for (let y = 1; y <= ny; y++) {
    for (let x = 1; x <= nx; x++) {
      const k = y * bw + x;
      if (!GB[k] && ((GB[k - 1] && GB[k + 1]) || (GB[k - bw] && GB[k + bw]))) n++;
    }
  }
  return n;
}

// The one-wide gaps in the box and the ring round it: each tile of the ring is asked once.
export function raster_gaps_box(S, r, W, H, x0, y0, x1, y1) {
  const xa = Math.max(1, x0);
  const xb = Math.min(W - 2, x1);
  const ya = Math.max(1, y0);
  const yb = Math.min(H - 2, y1);
  if (xb < xa || yb < ya) return 0;
  const bw = xb - xa + 3;
  ask_ring(S, r, W, H, xa, xb, ya, yb, bw);
  return count_gaps(S.gb, bw, xb - xa + 1, yb - ya + 1);
}

// The prefix sums of the raster: P[(y + 1) * (W + 1) + x + 1] is the number of raised tiles in rows 0 .. y, columns 0 .. x.
function prefix_sums(S, r, W, H) {
  const P = S.gp;
  P.fill(0, 0, (W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let s = 0;
    for (let x = 0; x < W; x++) {
      s += r[y * W + x];
      P[(y + 1) * (W + 1) + x + 1] = P[y * (W + 1) + x + 1] + s;
    }
  }
}

function box_sum(P, W, x0, y0, x1, y1) {
  return P[(y1 + 1) * (W + 1) + x1 + 1] - P[y0 * (W + 1) + x1 + 1] - P[(y1 + 1) * (W + 1) + x0] + P[y0 * (W + 1) + x0];
}

// The blocking tiles of the band, found once: a tile with none raised near it, or all, is quickly told.
function blocked_band(S, r, W, H) {
  S.gbl.fill(0, 0, W * H);
  for (let y = S.gya - 3; y < S.gyb + 3; y++) {
    for (let x = S.gxa - 3; x < S.gxb + 3; x++) {
      const i = y * W + x;
      const skip = r[i] ? box_sum(S.gp, W, x - 1, y - 1, x + 1, y + 1) === 9 : box_sum(S.gp, W, x - 1, y - 3, x + 1, y + 2) === 0;
      if (!skip) S.gbl[i] = raster_blocked_at(r, W, H, x, y) ? 1 : 0;
    }
  }
}

// After an edit of the set s only the tiles it can reach (blockedAt reads 2 columns and 5 rows round a tile) are asked again.
function blocked_again(S, r, W, H, s) {
  let x0 = W;
  let x1 = -1;
  let y0 = H;
  let y1 = -1;
  for (let j = 0; j < S.gsl[s]; j++) {
    const a = S.gsx[s * SET_LEN + j];
    const c = S.gsy[s * SET_LEN + j];
    x0 = Math.min(x0, a);
    x1 = Math.max(x1, a);
    y0 = Math.min(y0, c);
    y1 = Math.max(y1, c);
  }
  for (let y = Math.max(S.gya - 3, y0 - REACH); y <= Math.min(S.gyb + 2, y1 + REACH); y++) {
    const xe = Math.min(S.gxb + 2, x1 + REACH);
    for (let x = Math.max(S.gxa - 3, x0 - REACH); x <= xe; x++) S.gbl[y * W + x] = raster_blocked_at(r, W, H, x, y) ? 1 : 0;
  }
}

function add_set(S, a, c) {
  const s = S.gn++;
  S.gsl[s] = 1;
  S.gsx[s * SET_LEN] = a;
  S.gsy[s * SET_LEN] = c;
}

// The low run through (x, y) on row yy (a bay's tip), when it is short.
function add_run(S, r, W, x, yy) {
  let a = x;
  let b = x;
  while (a > 1 && !r[yy * W + a - 1]) a--;
  while (b < W - 2 && !r[yy * W + b + 1]) b++;
  if (r[yy * W + x] || b - a >= RUN_MAX) return;
  const s = S.gn++;
  S.gsl[s] = b - a + 1;
  for (let t = a; t <= b; t++) {
    S.gsx[s * SET_LEN + t - a] = t;
    S.gsy[s * SET_LEN + t - a] = yy;
  }
}

// The edits tried at the gap (x, y), in order: for each distance 1 to 3 the low tiles then the raised ones on the ring, then the low runs
// of rows y - 1 .. y + 1.
function candidate_sets(S, r, W, x, y) {
  S.gn = 0;
  for (let d = 1; d <= 3; d++) {
    for (let raise = 1; raise >= 0; raise--) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === d && (r[(y + dy) * W + x + dx] === 1) !== (raise === 1)) add_set(S, x + dx, y + dy);
        }
      }
    }
  }
  for (let dy = -1; dy <= 1; dy++) add_run(S, r, W, x, y + dy);
}

// A set is left when it touches the raster's rim, a held tile, or raises a tile the rule keeps low.
function set_refused(S, r, W, H, lk, noRaise, s) {
  for (let j = 0; j < S.gsl[s]; j++) {
    const a = S.gsx[s * SET_LEN + j];
    const c = S.gsy[s * SET_LEN + j];
    if (a < 3 || c < 3 || a >= W - 3 || c >= H - 3) return true;
    if ((lk && lk[c * W + a]) || (!r[c * W + a] && noRaise[c * W + a])) return true;
  }
  return false;
}

function flip_set(S, r, W, s) {
  for (let j = 0; j < S.gsl[s]; j++) r[S.gsy[s * SET_LEN + j] * W + S.gsx[s * SET_LEN + j]] ^= 1;
}

// The gap at (x, y): the first set that leaves fewer gaps in the box round it and no more failing shape checks is kept; 1 when one was.
function close_gap(S, r, W, H, fr, lk, noRaise, x, y) {
  candidate_sets(S, r, W, x, y);
  let g0 = -1;
  let v0 = 0;
  for (let s = 0; s < S.gn; s++) {
    if (set_refused(S, r, W, H, lk, noRaise, s)) continue;
    if (g0 < 0) {
      g0 = raster_gaps_box(S, r, W, H, x - REACH, y - REACH, x + REACH, y + REACH);
      v0 = raster_viol_box(r, W, H, x - REACH, y - REACH, x + REACH, y + REACH, fr);
    }
    flip_set(S, r, W, s);
    const g1 = raster_gaps_box(S, r, W, H, x - REACH, y - REACH, x + REACH, y + REACH);
    if (g1 < g0 && raster_viol_box(r, W, H, x - REACH, y - REACH, x + REACH, y + REACH, fr) <= v0) {
      blocked_again(S, r, W, H, s);
      return 1;
    }
    flip_set(S, r, W, s);
  }
  return 0;
}

function is_gap(S, W, gi) {
  const bl = S.gbl;
  if (bl[gi]) return false;
  return (bl[gi - 1] && bl[gi + 1]) || (bl[gi - W] && bl[gi + W]);
}

// One round: the first gap in raster order that an edit closes; 1 when there was one.
function gaps_round(S, r, W, H, rule, lk, noRaise) {
  for (let y = S.gya; y < S.gyb; y++) {
    for (let x = S.gxa; x < S.gxb; x++) {
      if (is_gap(S, W, y * W + x) && close_gap(S, r, W, H, rule.faceRows, lk, noRaise, x, y)) return 1;
    }
  }
  return 0;
}

// Each one-wide gap is closed by the first edit that leaves fewer gaps round it and no more failing shape checks; r is edited in place;
// returns the number
// of gaps closed (at most 16 rounds). noRaise: the tiles the rule may not raise.
export function raster_fix_gaps(S, r, W, H, rule, lk, noRaise) {
  const wr = rule.window;
  S.gxa = Math.max(5, (wr - 1) * CW - 6);
  S.gxb = Math.min(W - 5, (wr + 2) * CW + 6);
  S.gya = Math.max(5, (wr - 1) * CH - 6);
  S.gyb = Math.min(H - 5, (wr + 2) * CH + 6);
  prefix_sums(S, r, W, H);
  blocked_band(S, r, W, H);
  let fixed = 0;
  for (let round = 0; round < GAP_ROUNDS; round++) {
    if (!gaps_round(S, r, W, H, rule, lk, noRaise)) break;
    fixed++;
  }
  return fixed;
}
