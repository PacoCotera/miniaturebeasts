// How a find is chosen (reference gen7/hold.mjs:181-190, 388-391: apart, take, nearTile): a find is a tile of a kind's pool at least two
// tiles from the finds chosen (one when none is), by the draw of the tag; a find may be set by a herd.
//   find_add(S, F, kind, x, y)             a find of the kind at the tile into F (the keys of hold-out.mjs at their defaults): its
//                                          index, -1 if full
//   find_apart(S, F, x, y, d)              1 when no find chosen is within d - 1 tiles (Chebyshev) of the tile, and the landmark's tile
//                                          is at least two off
//   find_take(S, F, kind, tag, near)       takes a find of the kind from its pool: near is a herd's index (the nearest tile within 8
//                                          steps of its tile), -1 for none; answers the find's index, -1 when the pool has no tile for it
//   find_near_tile(S, F, hd)               a pod on the nearest free tile (within three rings) of the herd hd, which no pool holds:
//                                          its index, or -1.
import { ground_free, pool_remove_at_xy } from './hold-ground.mjs';
import { FIND_POD, FIND_WORDS, FIND_CAP } from './hold-k.mjs';
import { hold_roulette, hold_u_sss } from './hold-hash.mjs';

const NEAR_STEPS = 8;
const NEAR_RINGS = 3;

export function find_add(S, F, kind, x, y) {
  if (F.nfind >= FIND_CAP) {
    S.over++;
    return -1;
  }
  const i = F.nfind++;
  F.find_x[i] = x;
  F.find_y[i] = y;
  F.find_kind[i] = kind;
  F.find_herd[i] = -1;
  F.find_hollow[i] = -1;
  F.find_what[i] = 0;
  F.find_forced[i] = 0;
  F.find_spot[i] = -1;
  return i;
}

export function find_apart(S, F, x, y, d) {
  for (let i = 0; i < F.nfind; i++) {
    if (Math.max(Math.abs(F.find_x[i] - x), Math.abs(F.find_y[i] - y)) < d) return 0;
  }
  if (S.lm_tx >= 0 && Math.max(Math.abs(S.lm_tx - x), Math.abs(S.lm_ty - y)) < 2) return 0;
  return 1;
}

// The entries of the pool that are at least d apart from the finds chosen: their indexes into S.use, answers their count.
function use_list(S, F, P, d) {
  let n = 0;
  for (let i = 0; i < P.n; i++) {
    if (find_apart(S, F, P.x[i], P.y[i], d) === 1) S.use[n++] = i;
  }
  return n;
}

// The entry of the use list nearest the herd by steps (then the lowest row, then column), when it is within NEAR_STEPS, else -1.
function nearest_use(S, P, n, hd) {
  let best = -1;
  let bd = 0;
  for (let i = 0; i < n; i++) {
    const t = S.use[i];
    const d = Math.abs(P.x[t] - S.hd_x[hd]) + Math.abs(P.y[t] - S.hd_y[hd]);
    if (best < 0 || d < bd || (d === bd && (P.y[t] < P.y[best] || (P.y[t] === P.y[best] && P.x[t] < P.x[best])))) {
      best = t;
      bd = d;
    }
  }
  return best >= 0 && bd <= NEAR_STEPS ? best : -1;
}

export function find_take(S, F, kind, tag, near) {
  const P = S.pools[kind];
  let n = use_list(S, F, P, 2);
  if (n === 0) n = use_list(S, F, P, 1);
  let t = near >= 0 && n > 0 ? nearest_use(S, P, n, near) : -1;
  if (t < 0) {
    for (let i = 0; i < n; i++) S.wt[i] = P.wt[S.use[i]];
    const r = hold_roulette(S.wt, n, hold_u_sss(S.h0, 'tile', tag, FIND_WORDS[kind]));
    t = r < 0 ? -1 : S.use[r];
  }
  if (t < 0) return -1;
  const x = P.x[t];
  const y = P.y[t];
  pool_remove_at_xy(P, x, y);
  return find_add(S, F, kind, x, y);
}

export function find_near_tile(S, F, hd) {
  for (let r = 1; r <= NEAR_RINGS; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = S.hd_x[hd] + dx;
        const y = S.hd_y[hd] + dy;
        if (ground_free(S, x, y) === 1 && find_apart(S, F, x, y, 1) === 1) return find_add(S, F, FIND_POD, x, y);
      }
    }
  }
  return -1;
}
