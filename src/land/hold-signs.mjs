// The land's own clues: tracks along a herd's real path to where it beds down (reference gen7/hold.mjs:237-245, section 4.3 of the
// scheme). The moss hollows and the reed line are made with the finds (hold-finds.mjs: they name finds).
//   place_tracks(S, F)   for each of the first two herds of the cell, a route over the main ground from the middle of its longest way
//   in to the
//                        pod it set (else to where the herd stands), as a sign into F: its kind, the herd's kind, the tile it beds down
//                        at, and
//                        every second point of the route and its last (path_x, path_y)
// A route needs four cells at least to be a sign. Its cost a step is 1 and a hashed share of 0.4 (a double); the route is the A* of the
// terrain (streams-route.mjs), on the cell's own tiles, whose index is (y - 1) * CW + x - 1.
import { CW, CH } from './levels-k.mjs';
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT } from './edge.mjs';
import { land_route } from './streams-route.mjs';
import { SIGN_TRACKS } from './hold-k.mjs';
import { ground_free } from './hold-ground.mjs';
import { hold_u_sii } from './hold-hash.mjs';

const TRACK_HERDS = 2;
const TRACK_MIN = 4;
const TRACK_WOBBLE = 0.4;
const TRACK_WEIGHT = 2;   // the A*'s weight on the distance left (the reference's default)

// The longest way in (the first on a tie), or -1.
function longest_opening(O) {
  let best = -1;
  for (let i = 0; i < O.n; i++) {
    if (best < 0 || O.to[i] - O.from[i] > O.to[best] - O.from[best]) best = i;
  }
  return best;
}

// The tile index of the middle of a way in's run, on the cell's own side.
function mouth_index(O, i) {
  const mid = (O.from[i] + O.to[i]) >> 1;
  if (O.side[i] === SIDE_UP) return mid - 1;
  if (O.side[i] === SIDE_DOWN) return (CH - 1) * CW + mid - 1;
  return O.side[i] === SIDE_LEFT ? (mid - 1) * CW : (mid - 1) * CW + CW - 1;
}

// The cost of a step from the tile c to the tile n: a free tile of the main ground, or the end tile; no step otherwise.
function step_cost(c, n, S) {
  const x = (n % CW) + 1;
  const y = ((n / CW) | 0) + 1;
  if (n !== S.trk_to && ground_free(S, x, y) === 0) return -1;
  return 1 + TRACK_WOBBLE * hold_u_sii(S.h0, 'trk', x, y);
}

// The first find a herd set, else the herd's own tile: where it beds down, as the tile index of the cell's own tiles into S.trk_to.
function bed_of(S, F, i) {
  for (let f = 0; f < F.nfind; f++) {
    if (F.find_herd[f] === S.hd_sp[i]) return (F.find_y[f] - 1) * CW + F.find_x[f] - 1;
  }
  return (S.hd_y[i] - 1) * CW + S.hd_x[i] - 1;
}

function track_sign(S, F, i, n) {
  const si = F.nsign++;
  F.sg_kind[si] = SIGN_TRACKS;
  F.sg_sp[si] = S.hd_sp[i];
  F.sg_tx[si] = (S.trk_to % CW) + 1;
  F.sg_ty[si] = ((S.trk_to / CW) | 0) + 1;
  F.sg_p0[si] = F.npath;
  const path = S.route.path;
  for (let k = 0; k < n; k++) {
    if (k % 2 !== 0 && k !== n - 1) continue;
    F.path_x[F.npath] = (path[k] % CW) + 1;
    F.path_y[F.npath++] = ((path[k] / CW) | 0) + 1;
  }
  F.sg_pn[si] = F.npath - F.sg_p0[si];
}

export function place_tracks(S, F) {
  const op = longest_opening(S.O);
  for (let i = 0; i < S.nherd && i < TRACK_HERDS && op >= 0; i++) {
    S.trk_to = bed_of(S, F, i);
    const n = land_route(S.route, CW, CH, mouth_index(S.O, op), S.trk_to, step_cost, S, TRACK_WEIGHT);
    if (n >= TRACK_MIN) track_sign(S, F, i, n);
  }
}
