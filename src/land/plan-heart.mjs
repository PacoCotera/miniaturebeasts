// The heart of a place (reference gen7/places.mjs:218-260): a 7 x 5 stamp (or the 5 x 3 bed), in tiers.
//   Tier 1: 2 to 6 tiles off the spine, 6 or more walking tiles from every way in, seen from a way in.
//   Tier 2 (a cramped place): 1 to 6 off the spine, 4 or more from the ways in, no sight needed.
//   Tier 3: the 5 x 3 bed, as tier 2 (and a last one, 0 to 9 off the spine, 2 or more from the ways in).
// Among a tier's spots one is drawn by the cell's hash, weighted toward the far ones. A bed prefers grass: a footprint 70% grass wins over
// one that is not, so its patch has ground to lie on; a tier with no such footprint is kept as the fall-back and the later tiers are tried
// for one; the first tier that has one takes it, and when none does the first tier's spot stands.
//   land_heart(P, W)   places the heart in the plan P (its overhang, if the destination asked for one, stands for it), with the work W set
//                      as plan-rect.mjs says plus W.heart_kind (STK_BED or STK_SPLIT)
import { STK_BED, STK_SPLIT, ROLE_HEART, PW, PH, EDGE } from './plan-k.mjs';
import { stamp_pick } from './plan-stamps.mjs';
import { unit_layout, unit_heart } from './plan-hash.mjs';
import { rect_ok, far_ok, sees, spot_make, round1, line_x } from './plan-rect.mjs';

const GRASSY_AT = 0.7;        // the share of a bed's footprint that is grass for its patch to have ground to lie on
const TIERS = 4;
// By tier: the stamp's kind (the heart's own for the first two, the cramped bed for the others), the spine distance asked, the walking
// distance from every way in, and whether a way in must see it.
const T_SPINE_MIN = Int8Array.of(2, 1, 1, 0);
const T_SPINE_MAX = Int8Array.of(6, 6, 6, 9);
const T_ENTRY_MIN = Int8Array.of(6, 4, 4, 2);
const T_SIGHT = Uint8Array.of(1, 0, 0, 0);

// ---- the candidates of a tier ----

export function cands_new(cap) {
  return { n: 0, sx: new Int32Array(cap), sy: new Int32Array(cap), cx: new Int32Array(cap), cy: new Int32Array(cap),
    de: new Float64Array(cap),
      seen: new Int32Array(cap), tot: 0, tier: 0, s0: -1 };
}

// The candidate k of src as the candidate m of dst.
function cand_move(dst, m, src, k) {
  dst.sx[m] = src.sx[k];
  dst.sy[m] = src.sy[k];
  dst.cx[m] = src.cx[k];
  dst.cy[m] = src.cy[k];
  dst.de[m] = src.de[k];
  dst.seen[m] = src.seen[k];
}

function cands_copy(dst, src) {
  dst.n = src.n;
  dst.tot = src.tot;
  dst.tier = src.tier;
  dst.s0 = src.s0;
  for (let i = 0; i < src.n; i++) cand_move(dst, i, src, i);
}

// The first way-in sample that sees the tile, or -1.
function seen_from(P, W, cx, cy) {
  for (let i = 0; i < P.samples.n; i++) if (sees(W, P.samples.x[i], P.samples.y[i], cx, cy)) return i;
  return -1;
}

// Does the tile (cx, cy) take the tier's distances from the spine and the ways in? A tile no way in reaches is no candidate.
function distances_ok(P, tier, i) {
  const ds = P.dsp[i];
  const de = P.dent[i];
  return ds >= T_SPINE_MIN[tier] && ds <= T_SPINE_MAX[tier] && de >= T_ENTRY_MIN[tier] && de !== Infinity;
}

// The stamp's footprints that fit about each tile of the frame, into C.
function tier_cands(P, W, tier, C) {
  const ST = W.ST;
  const s0 = C.s0;
  C.n = 0;
  C.tot = 0;
  for (let cy = 2; cy <= PH - 3; cy++) {
    for (let cx = 2; cx <= PW - 3; cx++) {
      const i = cy * PW + cx;
      const sx = cx - (ST.w[s0] >> 1);
      const sy = cy - (ST.h[s0] >> 1);
      W.level = W.lvl[i];
      if (!distances_ok(P, tier, i) || !rect_ok(P, W, sx, sy, ST.w[s0], ST.h[s0]) || !far_ok(P, cx, cy)) continue;
      const seen = seen_from(P, W, cx, cy);
      if (T_SIGHT[tier] === 1 && seen < 0) continue;
      const k = C.n++;
      C.sx[k] = sx;
      C.sy[k] = sy;
      C.cx[k] = cx;
      C.cy[k] = cy;
      C.de[k] = P.dent[i];
      C.seen[k] = seen;
      C.tot += P.dent[i];
    }
  }
}

// ---- grass ----

// The share of a footprint that is grass, or a raised top that is grass.
function grass_share(P, W, C, k) {
  const ST = W.ST;
  let g = 0;
  for (let y = C.sy[k]; y < C.sy[k] + ST.h[C.s0]; y++) {
    for (let x = C.sx[k]; x < C.sx[k] + ST.w[C.s0]; x++) g += P.grass[y * PW + x] === 1 || P.top_grass[y * PW + x] === 1 ? 1 : 0;
  }
  return g / (ST.w[C.s0] * ST.h[C.s0]);
}

// Keeps the grassy candidates when some are (and the total is made again); answers 0 when none is grassy.
function grass_keep(P, W, C) {
  let m = 0;
  let tot = 0;
  for (let k = 0; k < C.n; k++) {
    if (grass_share(P, W, C, k) < GRASSY_AT) continue;
    cand_move(C, m, C, k);
    tot += C.de[m];
    m++;
  }
  if (m === 0) return 0;
  C.n = m;
  C.tot = tot;
  return 1;
}

// ---- the choice ----

// One of the candidates, drawn by the cell's hash and weighted toward the far ones.
function heart_pick(W, C) {
  let u = unit_heart(W.seed, W.X, W.Y, C.n) * C.tot;
  for (let k = 0; k < C.n; k++) {
    u -= C.de[k];
    if (u <= 0) return k;
  }
  return C.n - 1;
}

// The sight line from the way in to the heart's middle, for the quiet mask.
function sight_line(P, ax, ay, cx, cy) {
  const n = Math.max(Math.abs(cx - ax), Math.abs(cy - ay));
  P.line.n = 0;
  for (let k = 0; k <= n; k++) {
    P.line.x[P.line.n] = line_x(ax, cx, k, n);
    P.line.y[P.line.n] = line_x(ay, cy, k, n);
    P.line.n++;
  }
}

function heart_choose(P, W, C) {
  const k = heart_pick(W, C);
  const i = spot_make(P, W, C.s0, C.sx[k], C.sy[k]);
  if (i < 0) return;
  const at = C.cy[k] * PW + C.cx[k];
  P.role[i] = ROLE_HEART;
  P.tier[i] = C.tier >= 2 ? 3 : T_SIGHT[C.tier] === 1 ? 1 : 2;
  P.entry_dist[i] = round1(C.de[k]);
  P.spine_dist[i] = round1(P.dsp[at]);
  P.cands[i] = C.n;
  if (C.seen[k] >= 0) {
    P.seen_x[i] = P.samples.x[C.seen[k]];
    P.seen_y[i] = P.samples.y[C.seen[k]];
    sight_line(P, P.seen_x[i], P.seen_y[i], C.cx[k], C.cy[k]);
  }
}

// The stamp a tier lays: the heart's own for the first two tiers (the Split Stone's ground, or one of the land's beds), the cramped bed
// for the others; -1 when the file has none.
function tier_stamp(W, tier) {
  if (tier >= 2) return W.ST.cramped;
  if (W.heart_kind === STK_SPLIT) return W.ST.split;
  return stamp_pick(W.ST, STK_BED, W.land, unit_layout(W.seed, W.X, W.Y, 'sleepers-bed'));
}

function heart_exists(P) {
  for (let i = 0; i < P.ns; i++) if (P.role[i] === ROLE_HEART) return true;
  return false;
}

// Does the tier's heart keep to grass: a Split Stone's first two tiers always, else by the candidates' grass.
function tier_grassy(P, W, C, t) {
  return (t < 2 && W.heart_kind === STK_SPLIT) || grass_keep(P, W, C) === 1;
}

export function land_heart(P, W) {
  if (heart_exists(P)) return;
  const C = W.hc;
  W.ey = EDGE;
  let fallback = false;
  for (let t = 0; t < TIERS; t++) {
    C.s0 = tier_stamp(W, t);
    C.tier = t;
    if (C.s0 < 0) continue;
    tier_cands(P, W, t, C);
    if (C.n === 0) continue;
    const grassy = tier_grassy(P, W, C, t);
    if (!grassy && !fallback) {
      cands_copy(W.fb, C);
      fallback = true;
    }
    if (!grassy) continue;
    heart_choose(P, W, C);
    return;
  }
  if (fallback) heart_choose(P, W, W.fb);
}
