// The set pieces of a place, from the stamps (reference gen7/places.mjs:151-274): the overhang under a south face run, the heart (a
// sleepers' bed, or the Split Stone's ground where the region put that landmark), and a smaller spot besides, each placed by distance to
// the spine and the ways in and by sight from a way in.
//   land_spots(C, D, P, W)   places the set pieces of the plan P (its structure laid: the ways in, the spine, the distances) for the cell
//                            (W.seed, W.X, W.Y, W.land set, with the stamps W.ST), the seed's context C and decor D;
//                            sets P.dest_kind, P.dest_heart and P.cand.
import { L_ROCK } from './realm-level-k.mjs';
import { RW } from './realm-k.mjs';
import { HEART_OVERHANG } from './features-k.mjs';
import { land_landmark_at } from './landmarks.mjs';
import { LM_SPLIT } from './landmarks-k.mjs';
import { STK_BED, STK_SPLIT, ROLE_HEART, PW, PH, EDGE } from './plan-k.mjs';
import { unit_cand } from './plan-hash.mjs';
import { blocks_make, rect_ok, far_ok, spot_make, round1 } from './plan-rect.mjs';
import { land_heart } from './plan-heart.mjs';

const FACE_ROWS = 3;      
  // the face is 3 rock rows under the lip: the roof row is the last of them, the shelter starts on the foot row below
const FALLS_APART = 4;     // the roof's south face run lies this far from the falls' two face columns
const SPINE_FAR = 3;       // an overhang and a nook keep 3 tiles off the spine
const NEAR_CAP = 14;       // the nearest a way in's distance counts in a candidate's score
const OH_SHARE = 4;        // the overhang's and the nook's hashed share of the score
const NOOK_SHARE = 6;

// ---- the realm's destination here ----

// The first destination of the realm on the cell, or -1.
function dest_at(C, X, Y) {
  const R = C.W.R;
  for (let i = 0; i < R.nd; i++) if (R.d_c[i] === Y * RW + X) return i;
  return -1;
}

// ---- the overhang ----

function raised_at(W, x, y) {
  return x >= 0 && y >= 0 && x < PW && y < PH && W.lvl[y * PW + x] === 1;
}

// Does the 4 x 4 at (sx, sy) have a south face above it for its roof: the face's rows under the lip, two columns?
function roof_on_face(W, sx, sy) {
  if (!raised_at(W, sx + 1, sy - FACE_ROWS) || !raised_at(W, sx + 2, sy - FACE_ROWS)) return false;
  for (let k = 0; k < 3; k++) {
    if ((W.flags[(sy - k) * PW + sx + 1] & 1) === 0 || (W.flags[(sy - k) * PW + sx + 2] & 1) === 0) return false;
  }
  return true;
}

// The shelter's three rows below the roof walk, on low ground, off the spine, and are no solid tile.
function shelter_clear(P, W, sx, sy) {
  for (let i = 0; i < 4; i++) {
    for (let j = 1; j < 4; j++) {
      const k = (sy + j) * PW + sx + i;
      if (W.walk[k] === 0 || W.lvl[k] === 1 || P.spine[k] === 1 || (W.flags[k] & 1) !== 0) return false;
    }
  }
  return true;
}

// Beside falls: the roof's south face run lies at least FALLS_APART tiles from the falls' two face columns.
function falls_clear(W, sx, sy) {
  for (let i = 0; i < W.fl.n; i++) {
    const dx = Math.max(Math.max(W.fl.x[i] - (sx + 2), sx + 1 - (W.fl.x[i] + 1), 0), Math.abs(W.fl.y[i] - (sy - FACE_ROWS)));
    if (dx < FALLS_APART) return false;
  }
  return true;
}

function overhang_ok(P, W, sx, sy) {
  if (!roof_on_face(W, sx, sy) || !shelter_clear(P, W, sx, sy)) return false;
  if (!(P.dsp[(sy + 1) * PW + sx + 1] >= SPINE_FAR) || !falls_clear(W, sx, sy)) return false;
  W.level = 0;
  return rect_ok(P, W, sx, sy + 1, 4, 3);
}

// The best candidate (the highest score, then the highest row, then the first column), its place into W.bx, W.by; answers how many.
function overhang_best(P, W, first_row) {
  let n = 0;
  let best = -Infinity;
  for (let sy = first_row; sy <= PH - 6; sy++) {
    for (let sx = EDGE; sx <= PW - 6; sx++) {
      if (!overhang_ok(P, W, sx, sy)) continue;
      const sc = Math.min(P.dent[(sy + 1) * PW + sx + 1], NEAR_CAP) + OH_SHARE * unit_cand(W.seed, W.X, W.Y, 'oh', sx, sy);
      n++;
      if (sc > best) {
        best = sc;
        W.bx = sx;
        W.by = sy;
      }
    }
  }
  return n;
}

// A 4 x 4 whose top row lies on a south face run (the face row above its middle two is raised land's edge), shelter below it, 3+ tiles off
// the spine; the destination's heart when the realm asked for an overhang there.
function overhang(P, W, as_heart, dest_kind) {
  if (W.ST.overhang < 0) return;
  W.ey = as_heart ? 3 : EDGE;
  const n = overhang_best(P, W, as_heart ? 3 : EDGE);
  P.cand = n;
  if (n === 0) return;
  const i = spot_make(P, W, W.ST.overhang, W.bx, W.by);
  if (i < 0) return;
  const at = (W.by + 1) * PW + W.bx + 1;
  if (as_heart) {
    P.role[i] = ROLE_HEART;
    P.tier[i] = 0;
    P.dest[i] = dest_kind;
  }
  P.spine_dist[i] = round1(P.dsp[at]);
  P.entry_dist[i] = round1(P.dent[at]);
  P.cands[i] = n;
}

// ---- the nook ----

// A smaller spot besides: the nook (slab, moss, a stone), 3+ tiles off the spine, 8+ from the other spots; the best of the candidates by
// the way in's distance and a hashed share.
// Can the nook stamp nk lie with its centre at (cx, cy)?
function nook_ok(P, W, nk, cx, cy) {
  const i = cy * PW + cx;
  if (!(P.dsp[i] >= SPINE_FAR) || P.dent[i] === Infinity) return false;
  return far_ok(P, cx, cy) && rect_ok(P, W, cx - (W.ST.w[nk] >> 1), cy - (W.ST.h[nk] >> 1), W.ST.w[nk], W.ST.h[nk]);
}

function nook(P, W) {
  const nk = W.ST.nook;
  if (P.ns === 0 || nk < 0) return;
  W.ey = EDGE;
  let n = 0;
  let best = -Infinity;
  for (let cy = 2; cy <= PH - 3; cy++) {
    for (let cx = 2; cx <= PW - 3; cx++) {
      const i = cy * PW + cx;
      W.level = W.lvl[i];
      if (!nook_ok(P, W, nk, cx, cy)) continue;
      const sc = Math.min(P.dent[i], NEAR_CAP) + NOOK_SHARE * unit_cand(W.seed, W.X, W.Y, 'nook', cx, cy);
      n++;
      if (sc > best) {
        best = sc;
        W.bx = cx;
        W.by = cy;
      }
    }
  }
  if (n === 0) return;
  const at = W.by * PW + W.bx;
  const s = spot_make(P, W, nk, W.bx - (W.ST.w[nk] >> 1), W.by - (W.ST.h[nk] >> 1));
  if (s < 0) return;
  P.entry_dist[s] = round1(P.dent[at]);
  P.spine_dist[s] = round1(P.dsp[at]);
  P.cands[s] = n;
}

export function land_spots(C, D, P, W) {
  const e = land_landmark_at(C, C.pl.LM, D, W.X, W.Y);
  const lm = e >= 0 ? C.pl.LM.kind[e] : -1;
  const d = dest_at(C, W.X, W.Y);
  const own_split = lm === LM_SPLIT && W.land === L_ROCK;
  const as_heart = d >= 0 && C.W.R.d_heart[d] === HEART_OVERHANG && !own_split;
  P.dest_kind = d >= 0 ? C.W.R.d_kind[d] : -1;
  P.dest_heart = d >= 0 ? C.W.R.d_heart[d] : -1;
  W.heart_kind = own_split ? STK_SPLIT : STK_BED;
  blocks_make(D, P, W, lm);
  if (P.entries.n === 0) return;
  overhang(P, W, as_heart, P.dest_kind);
  land_heart(P, W);
  nook(P, W);
}
