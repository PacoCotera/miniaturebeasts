// Explorers' traces and strike marks (reference gen7/hold.mjs:246-261; section 4.7a of the scheme).
//   place_traces(S, F)    an outpost and a beacon, only where the region already places them (the cell is in its depots, in its
//   beacons): each on
//                         a tile at least two from the finds, by the draw of 'trace'
//   place_strikes(S, F)   the strike marks, by the land: on bare ground and ridges, at most two; a start's host cell holds at least
//   one, in
//                         reach of a Call from the middle of the place; a mark with an age (turns since the strike) and whether storm
//                         glass
//                         lies in it (sand only)
// The marks a cell holds on average: STRIKE_PER_CELL by the biome's odds, as many times as the bare ground is a 40th of a cell's tiles,
// at most two times; the whole number of it, and one more by a draw of the fraction (doubles, as the reference).
import { num_hypot } from './num.mjs';
import { TV_SAND, TV_SCREE } from './terrain-k.mjs';
import {
  STRIKE_PER_CELL, STRIKE_BIOME, STRIKE_GLASS_PCT, STRIKE_START_AGE, STRIKE_BARE_PER, STRIKE_APART, MID_REACH, MID_X, MID_Y, STRIKE_CAP,
  TRACE_OUTPOST, TRACE_BEACON,
} from './hold-k.mjs';
import { cell_tt, cell_covered } from './hold-cell.mjs';
import { land_hosts_strike } from './hold-starts.mjs';
import { find_apart } from './hold-take.mjs';
import { hold_roulette_ones, hold_u_s, hold_u_si, hold_h_si } from './hold-hash.mjs';

const TRACE_GAP = 2;
const MARKS_MAX = 2;
const MARKS_PER_CELL_MAX = 2;

function trace_add(S, F, kind) {
  const g = S.ground;
  let n = 0;
  for (let i = 0; i < g.tn; i++) {
    if (find_apart(S, F, g.tx[i], g.ty[i], TRACE_GAP) === 1) S.use[n++] = i;
  }
  const r = hold_roulette_ones(n, hold_u_s(S.h0, 'trace'));
  if (r < 0) return;
  const t = F.ntrace++;
  F.tr_kind[t] = kind;
  F.tr_x[t] = g.tx[S.use[r]];
  F.tr_y[t] = g.ty[S.use[r]];
}

export function place_traces(S, F) {
  if (S.G.dp_mark[S.c] === 1) trace_add(S, F, TRACE_OUTPOST);
  if (S.G.bc_mark[S.c] === 1) trace_add(S, F, TRACE_BEACON);
}

// The tiles a mark may lie on: the bare tiles, else every free tile (with its terrain); those no prop's picture covers when there are
// any (a cell with no tile clear of a prop keeps its mark on the old pool: counted, never dropped). Into S.mk_x, S.mk_y, S.mk_t.
function mark_pool(S) {
  const g = S.ground;
  const all = S.bare.n > 0 ? S.bare.n : g.tn;
  for (let i = 0; i < all; i++) mark_at(S, i, i);
  let n = 0;
  for (let i = 0; i < all; i++) {
    if (cell_covered(S, S.mk_x[i], S.mk_y[i]) === 1) continue;
    mark_at(S, n++, i);
  }
  // (the copy in place only moves entries down: entry n <= i, read before it is written)
  S.nmk = n > 0 ? n : all;
}

// The mark candidate i (of the bare tiles, else the free ones) into slot n of the list; slot n is never past i, so in place is safe.
function mark_at(S, n, i) {
  const bare = S.bare.n > 0;
  const x = bare ? S.bare.x[i] : S.ground.tx[i];
  const y = bare ? S.bare.y[i] : S.ground.ty[i];
  const t = bare ? S.bare.t[i] : cell_tt(S, x, y);
  S.mk_x[n] = x;
  S.mk_y[n] = y;
  S.mk_t[n] = t;
}

// The marks whose tile lies within MID_REACH of the middle of the place (a Call from there reaches 7 tiles round): into S.mid.
function mid_pool(S) {
  S.nmid = 0;
  for (let i = 0; i < S.nmk; i++) {
    if (num_hypot(S.mk_x[i] - MID_X, S.mk_y[i] - MID_Y) <= MID_REACH) S.mid[S.nmid++] = i;
  }
}

// Does the mark tile i keep clear of the marks, the finds and the landmark?
function mark_clear(S, F, x, y) {
  for (let s = 0; s < F.nstrike; s++) {
    if (Math.abs(F.st_x[s] - x) + Math.abs(F.st_y[s] - y) < STRIKE_APART) return false;
  }
  for (let f = 0; f < F.nfind; f++) {
    if (F.find_x[f] === x && F.find_y[f] === y) return false;
  }
  return S.lm_tx < 0 || x !== S.lm_tx || y !== S.lm_ty;
}

function strike_add(S, F, i, at) {
  const t = F.nstrike++;
  F.st_x[t] = S.mk_x[at];
  F.st_y[t] = S.mk_y[at];
  F.st_age[t] = hold_h_si(S.h0, 'age', i) % STRIKE_START_AGE;
  const sandy = S.mk_t[at] === TV_SAND || S.mk_t[at] === TV_SCREE;
  F.st_glass[t] = sandy && hold_h_si(S.h0, 'glass', i) % 100 < STRIKE_GLASS_PCT ? 1 : 0;
}

// The i-th mark: the first from the mid pool of a start's host cell (when it has one), else from the whole pool; clear of the others.
function strike_pick(S, F, i) {
  const from_mid = i === 0 && S.nmid > 0;
  const n = from_mid ? S.nmid : S.nmk;
  let m = 0;
  for (let k = 0; k < n; k++) {
    const at = from_mid ? S.mid[k] : k;
    if (mark_clear(S, F, S.mk_x[at], S.mk_y[at])) S.use[m++] = at;
  }
  const r = hold_roulette_ones(m, hold_u_si(S.h0, 'strike', i));
  if (r >= 0 && F.nstrike < STRIKE_CAP) strike_add(S, F, i, S.use[r]);
}

export function place_strikes(S, F) {
  const exp = STRIKE_PER_CELL * STRIKE_BIOME[S.G.biome] * Math.min(MARKS_PER_CELL_MAX, S.bare.n / STRIKE_BARE_PER);
  let nm = Math.floor(exp) + (hold_u_s(S.h0, 'strikes') < exp - Math.floor(exp) ? 1 : 0);
  const host = land_hosts_strike(S.C, S.ST, S.X, S.Y) === 1;
  if (host && nm < 1) nm = 1;
  mark_pool(S);
  S.nmid = 0;
  if (host) mid_pool(S);
  for (let i = 0; i < Math.min(nm, MARKS_MAX); i++) strike_pick(S, F, i);
}
