// What the set pieces are placed with (reference gen7/places.mjs:153-192): the blocks a spot keeps off, the rectangle a spot may stand on,
// how far apart the spots are, what a way in sees, and a stamp laid on the ground as a spot of the plan.
// The work W holds, set by the placing before it asks (plan-spots.mjs): seed, X, Y (the cell), land (its code), ST (the stamps), and for
// rect_ok the level and the first row the candidate's tiles must be on: W.level, W.ey.
//   blocks_make(D, P, W, lm)   the blocks: the ways up (their foot and the rows above), the Hollow Tree's keep-off boxes, and the
//   landmark's
//                              own ground, for the landmark kind lm (-1 for none)
//   rect_ok(P, W, sx, sy, fw, fh)   the rectangle's tiles walk, are off the spine, on W.level, inside the frame's EDGE (rows from W.ey),
//                              and clear of the blocks (the one tile beyond) and the spots placed (GAP tiles beyond)
//   far_ok(P, cx, cy)          a centre is 8 tiles or more from the centre of every spot placed
//   sees(W, ax, ay, bx, by)    a way in at (ax, ay) sees (bx, by): within SIGHT tiles, no thicket between, and a viewer on low ground is
//   not
//                              behind a raised face
//   spot_make(P, W, s, sx, sy) the stamp s laid at (sx, sy) as the next spot of the plan (mirrored by the cell's hash, its walls drawn by
//   it);
//                              answers its index, or -1 when P holds SPOT_MAX; the caller sets role, tier, dest, the distances and the
//                              candidates
//   round1(x)                  the distance to a tenth of a tile, as the reference writes it (`+x.toFixed(1)`)
import { TV_THICKET } from './terrain-k.mjs';
import { num_hypot, num_round } from './num.mjs';
import { decor_hollow_sites_in } from './decor.mjs';
import { LM_REEDPOOL, LM_WINDSTEP } from './landmarks-k.mjs';
import { stamp_cell } from './plan-stamps.mjs';
import { unit_flip, unit_wall } from './plan-hash.mjs';
import { PW, PH, EDGE, GAP, SIGHT, BLOCK_CAP, SPOT_CELLS, ROLE_SPOT } from './plan-k.mjs';

const HOLLOW_NEAR = 12;     // the Hollow Tree's sites are asked this far round the frame

function block_add(W, x, y, w, h, gap) {
  const B = W.blk;
  if (B.n === BLOCK_CAP) {
    W.over++;
    return;
  }
  B.x[B.n] = x;
  B.y[B.n] = y;
  B.w[B.n] = w;
  B.h[B.n] = h;
  B.gap[B.n] = gap;
  B.n++;
}

function hollow_blocks(D, W) {
  const K = D.R.keepTree;
  decor_hollow_sites_in(D, W.x0 - HOLLOW_NEAR, W.y0 - HOLLOW_NEAR, W.x0 + PW + HOLLOW_NEAR, W.y0 + PH + HOLLOW_NEAR, W.hs);
  for (let i = 0; i < W.hs.n; i++) {
    const hx = W.hs.x[i] - W.x0;
    const hy = W.hs.y[i] - W.y0;
    if (hx > -HOLLOW_NEAR && hy > -HOLLOW_NEAR && hx < PW + HOLLOW_NEAR && hy < PH + HOLLOW_NEAR) {
      block_add(W, hx - K.left, hy - K.up, K.left + K.right + 1, K.up + K.down + 1, 1);
    }
  }
}

export function blocks_make(D, P, W, lm) {
  W.blk.n = 0;
  for (let i = 0; i < P.ways.n; i++) block_add(W, P.ways.x[i] - 1, P.ways.y[i] - 1, P.ways.w[i] + 2, 5, 1);
  hollow_blocks(D, W);
  if (lm === LM_REEDPOOL) block_add(W, 7, 9, 11, 12, 1);
  if (lm === LM_WINDSTEP) {
    for (let i = 0; i < P.ways.n; i++) block_add(W, P.ways.x[i] - 3, P.ways.y[i] - 5, P.ways.w[i] + 6, 5, 1);
  }
}

function hits_blocks(W, sx, sy, fw, fh) {
  const B = W.blk;
  for (let k = 0; k < B.n; k++) {
    const g = B.gap[k];
    if (sx < B.x[k] + B.w[k] + g && B.x[k] < sx + fw + g && sy < B.y[k] + B.h[k] + g && B.y[k] < sy + fh + g) return true;
  }
  return false;
}

function hits_spots(P, sx, sy, fw, fh) {
  for (let k = 0; k < P.ns; k++) {
    if (sx < P.x[k] + P.w[k] + GAP && P.x[k] < sx + fw + GAP && sy < P.y[k] + P.h[k] + GAP && P.y[k] < sy + fh + GAP) return true;
  }
  return false;
}

function tiles_ok(P, W, sx, sy, fw, fh) {
  for (let y = sy; y < sy + fh; y++) {
    for (let x = sx; x < sx + fw; x++) {
      if (x < EDGE || y < W.ey || x > PW - 1 - EDGE || y > PH - 1 - EDGE) return false;
      if (W.walk[y * PW + x] === 0 || P.spine[y * PW + x] === 1 || W.lvl[y * PW + x] !== W.level) return false;
    }
  }
  return true;
}

export function rect_ok(P, W, sx, sy, fw, fh) {
  return !hits_blocks(W, sx, sy, fw, fh) && !hits_spots(P, sx, sy, fw, fh) && tiles_ok(P, W, sx, sy, fw, fh);
}

export function far_ok(P, cx, cy) {
  for (let k = 0; k < P.ns; k++) {
    if (Math.max(Math.abs(cx - (P.x[k] + (P.w[k] >> 1))), Math.abs(cy - (P.y[k] + (P.h[k] >> 1)))) < 8) return false;
  }
  return true;
}

// One tile of the line from a to b: the step k of n.
export function line_x(ax, bx, k, n) {
  return num_round(ax + (bx - ax) * k / n);
}

// Is the tile of the sight line blocked: out of the frame, thicket, or a raised face for a viewer on low ground?
function line_blocked(W, x, y, view) {
  if (x < 0 || y < 0 || x >= PW || y >= PH) return true;
  if (W.terrain[y * PW + x] === TV_THICKET) return true;
  return W.lvl[y * PW + x] !== W.lvl[view] && W.lvl[view] === 0;
}

export function sees(W, ax, ay, bx, by) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (n === 0 || num_hypot(bx - ax, by - ay) > SIGHT) return false;
  for (let k = 0; k <= n; k++) {
    if (line_blocked(W, line_x(ax, bx, k, n), line_x(ay, by, k, n), ay * PW + ax)) return false;
  }
  return true;
}

function cells_lay(P, W, i, s, sx, sy) {
  const ST = W.ST;
  const at = i * SPOT_CELLS;
  let n = 0;
  for (let j = 0; j < ST.h[s]; j++) {
    for (let k = 0; k < ST.w[s]; k++) {
      let c = stamp_cell(ST, s, P.flip[i], k, j);
      if (c === 114) c = unit_wall(W.seed, W.X, W.Y, sx + k, sy + j) < 0.5 ? 82 : 46;
      if (c === 46) continue;
      P.c_x[at + n] = sx + k;
      P.c_y[at + n] = sy + j;
      P.c_k[at + n] = c;
      n++;
    }
  }
  P.nc[i] = n;
}

export function spot_make(P, W, s, sx, sy) {
  if (P.ns === P.id.length) {
    P.over++;
    return -1;
  }
  const ST = W.ST;
  const i = P.ns++;
  P.id[i] = s;
  P.kind[i] = ST.kind[s];
  P.flip[i] = unit_flip(W.seed, W.X, W.Y, sx, sy) < 0.5 && ST.flip[s] === 1 ? 1 : 0;
  P.x[i] = sx;
  P.y[i] = sy;
  P.w[i] = ST.w[s];
  P.h[i] = ST.h[s];
  P.ax[i] = sx + (P.flip[i] === 1 ? ST.w[s] - 1 - ST.ax[s] : ST.ax[s]);
  P.ay[i] = sy + ST.ay[s];
  P.role[i] = ROLE_SPOT;
  P.tier[i] = -1;
  P.dest[i] = -1;
  P.seen_x[i] = -1;
  P.seen_y[i] = -1;
  cells_lay(P, W, i, s, sx, sy);
  return i;
}

// The distance to a tenth of a tile: a float32 table's value times ten is exact, so the nearest tenth, a tie up, is whole-number work.
export function round1(x) {
  return Number.isFinite(x) ? Math.floor(x * 10 + 0.5) / 10 : x;
}
