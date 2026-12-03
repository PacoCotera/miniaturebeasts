// The finds of a cell (reference gen7/hold.mjs:178-236, 286-293: the count, the pods by the herds, a moss hollow, a pearl, the rest by
// the mix of today's templates, a start's guarantees).
//   find_count(S, supply)   how many finds the cell holds: the realm mean FIND_MEAN, 2 to 9, from the cell's fields (how much cover and
//   wet
//                           ground and rock it has: supply is the pools' entries) and a hashed spread
//   place_finds(S, F, count)  the finds into F, in the reference's order: the set pieces' find slots take finds from the place's count
//   and
//                           from its kind shares, never add (the tiles are kept for them: out of every pool), the herds' pods, the moss
//                           and
//                           the pearl are taken as before, then the rest of the count is planned as a list of kinds drawn by today's
//                           mix; a
//                           slot takes its kind off that list, or stays bare when the list holds none of it; what is left of the list
//                           fills
//                           the rest; a start's cell is given a stone and a pod if it has none
import { num_round } from './num.mjs';
import { L_MEADOW, L_POND, L_ROCK, L_WOOD } from './realm-level-k.mjs';
import { CH_POD, CH_STONE, CH_CHANCE } from './content-k.mjs';
import {
  FIND_FRUIT, FIND_DEW, FIND_STONE, FIND_POD, FIND_MATERIAL, FIND_KINDS, FIND_MEAN, FIND_OFFSET, FIND_MIN, FIND_MAX, FIND_PER_TILES,
  FIND_ROOM_TILES, KIND_SHARE, SPRING_CUPS, MIX_FIX, SUPPLY_FULL, FIND_WORDS, FIND_GUARD, GUARD_TAGS, HERD_TAGS, START_TAGS, SIGN_MOSS,
  SIGN_REEDLINE, SIGN_FIND_CAP, WATER_TERRAIN,
} from './hold-k.mjs';
import { cell_near, cell_near_terrain } from './hold-cell.mjs';
import { ground_free, pool_remove_at_xy, near_reed } from './hold-ground.mjs';
import { find_add, find_apart, find_take, find_near_tile } from './hold-take.mjs';
import { hold_roulette, hold_roulette_ones, hold_h_s, hold_u_s, hold_u_si, hold_u_ss } from './hold-hash.mjs';

const MOSS_ODDS = 0.3;
const MOSS_AT_COUNT = 5;
const MOSS_TREES = 2;
const MOSS_REACH = 2;
const MOSS_FINDS = 2;
const PEARL_ODDS = 0.4;
const HERD_PODS = 2;
const SPREAD = 1000;
const SPREAD_DIV = 1500;
const SPREAD_GAIN = 3.6;
const RICH_GAIN = 1.3;
const RICH_FROM = 260;
const RICH_SPAN = 300;
const LEAN_WILD = 0.25;
const LEAN_POND = 0.15;
const ROOM_LOSS = -1.5;
const KEEP_APART = 2;

export function find_count(S, supply) {
  const h = S.h0;
  const z = ((hold_h_s(h, 'n1') % SPREAD) + (hold_h_s(h, 'n2') % SPREAD) + (hold_h_s(h, 'n3') % SPREAD)) / SPREAD_DIV - 1;
  const rich = Math.max(-1, Math.min(1, (supply - RICH_FROM) / RICH_SPAN));
  const room = S.ground.tn < FIND_ROOM_TILES ? ROOM_LOSS : 0;
  const lean = S.land === L_WOOD || S.land === L_ROCK ? LEAN_WILD : S.land === L_POND ? LEAN_POND : 0;
  const v = FIND_MEAN + FIND_OFFSET + SPREAD_GAIN * z + RICH_GAIN * rich + lean + room;
  return Math.max(FIND_MIN, Math.min(FIND_MAX, num_round(v), Math.floor(S.ground.tn / FIND_PER_TILES)));
}

// A kind's weight follows its supply: scarce ground (a sand strip, one bush) gets fewer of its kind than the mix says (the spring's
// cups are added to dew).
function kind_weights(S, wt) {
  for (let k = 0; k < FIND_KINDS; k++) {
    const P = S.pools[k];
    let sum = 0;
    for (let i = 0; i < P.n; i++) sum += P.wt[i];
    wt[k] = P.n > 0 ? (KIND_SHARE[k] + (k === FIND_DEW ? SPRING_CUPS : 0)) * MIX_FIX[k] * Math.min(1, sum / SUPPLY_FULL[k]) : 0;
  }
}

// The kind a slot's letter takes: a pod, a stone, or by the land the land's own kind.
function slot_kind(S, letter) {
  if (letter === CH_POD) return FIND_POD;
  if (letter === CH_STONE || letter === CH_CHANCE) return FIND_STONE;
  if (S.land === L_MEADOW) return FIND_FRUIT;
  return S.land === L_ROCK ? FIND_STONE : FIND_DEW;
}

// The plan's slots on tiles of the main ground (in the order they are filled): S.slot_t; their tiles leave every pool.
function slot_tiles(S) {
  const CT = S.CT;
  S.nslot_t = 0;
  for (let i = 0; i < CT.nslot; i++) {
    const s = CT.slot_ord[i];
    if (ground_free(S, CT.slot_x[s], CT.slot_y[s]) === 1) S.slot_t[S.nslot_t++] = s;
  }
  for (let i = 0; i < S.nslot_t; i++) {
    const s = S.slot_t[i];
    for (let k = 0; k < FIND_KINDS; k++) pool_remove_at_xy(S.pools[k], CT.slot_x[s], CT.slot_y[s]);
  }
}

// A pod near each herd (the awake creatures set pods by their herds), at most two a cell.
function herd_pods(S, F) {
  for (let i = 0; i < S.nherd && i < HERD_PODS; i++) {
    let f = find_take(S, F, FIND_POD, HERD_TAGS[i], i);
    if (f < 0) f = find_near_tile(S, F, i);
    if (f >= 0) F.find_herd[f] = S.hd_sp[i];
  }
}

// The dew pool's entry for a moss hollow: in damp shade, drawn by weight; its index, or -1.
function moss_spot(S) {
  const P = S.pools[FIND_DEW];
  let n = 0;
  for (let i = 0; i < P.n; i++) {
    if (cell_near(S.trees, P.x[i], P.y[i], 3) < MOSS_TREES) continue;
    S.use[n] = i;
    S.wt[n++] = P.wt[i];
  }
  const r = hold_roulette(S.wt, n, hold_u_s(S.h0, 'mosspick'));
  return r < 0 ? -1 : S.use[r];
}

// The pool's entries within MOSS_REACH of the hollow (kept as they are now: the pools change as the finds are taken): into xs, ys.
function box_of(P, mx, my, xs, ys) {
  let n = 0;
  for (let i = 0; i < P.n; i++) {
    if (Math.abs(P.x[i] - mx) <= MOSS_REACH && Math.abs(P.y[i] - my) <= MOSS_REACH) {
      xs[n] = P.x[i];
      ys[n++] = P.y[i];
    }
  }
  return n;
}

function moss_take(S, F, kind, x, y) {
  const f = find_add(S, F, kind, x, y);
  pool_remove_at_xy(S.pools[kind], x, y);
  return f;
}

// A moss hollow, kept as two readings: full cups, and a pod asleep under the moss.
function moss_hollow(S, F, count) {
  if (count < MOSS_AT_COUNT || hold_u_s(S.h0, 'moss') >= MOSS_ODDS) return;
  const m = moss_spot(S);
  if (m < 0) return;
  const mx = S.pools[FIND_DEW].x[m];
  const my = S.pools[FIND_DEW].y[m];
  const ng = moss_finds(S, F, mx, my);
  if (ng >= MOSS_FINDS) moss_sign(S, F, mx, my, ng);
}

// The hollow's finds into S.moss_f: two cups (the first and the third of those within reach, or the first twice), then the first pod that
// is clear of the rest; answers their count.
function moss_finds(S, F, mx, my) {
  const nc = box_of(S.pools[FIND_DEW], mx, my, S.cup_x, S.cup_y);
  const nu = box_of(S.pools[FIND_POD], mx, my, S.under_x, S.under_y);
  let ng = 0;
  for (let k = 0; k < MOSS_FINDS && nc > 0; k++) {
    const at = (k * 2) % nc;
    if (find_apart(S, F, S.cup_x[at], S.cup_y[at], 1) === 1) S.moss_f[ng++] = moss_take(S, F, FIND_DEW, S.cup_x[at], S.cup_y[at]);
  }
  for (let i = 0; i < nu; i++) {
    if (find_apart(S, F, S.under_x[i], S.under_y[i], 1) === 0) continue;
    S.moss_f[ng++] = moss_take(S, F, FIND_POD, S.under_x[i], S.under_y[i]);
    break;
  }
  return ng;
}

function moss_sign(S, F, mx, my, ng) {
  const si = F.nsign++;
  F.sg_kind[si] = SIGN_MOSS;
  F.sg_x[si] = mx;
  F.sg_y[si] = my;
  F.sg_nf[si] = ng;
  for (let i = 0; i < ng; i++) {
    F.sg_f[si * SIGN_FIND_CAP + i] = S.moss_f[i];
    F.find_hollow[S.moss_f[i]] = si;
  }
}

// A pearl may lie in the shallows by the reeds; the reed line sign records where the banks are and which find is the pearl.
function pearl(S, F) {
  if (S.reeds.n === 0) return;
  const g = S.ground;
  let n = 0;
  for (let i = 0; i < g.tn; i++) {
    const x = g.tx[i];
    const y = g.ty[i];
    const by_water = near_reed(S, x, y) && cell_near_terrain(S, x, y, 1, WATER_TERRAIN) === 1;
    if (by_water && find_apart(S, F, x, y, KEEP_APART) === 1) S.use[n++] = i;
  }
  let pick = -1;
  if (hold_u_s(S.h0, 'pearl') < PEARL_ODDS) pick = hold_roulette_ones(n, hold_u_s(S.h0, 'pearlpick'));
  let at = -1;
  if (pick >= 0) {
    at = find_add(S, F, FIND_MATERIAL, g.tx[S.use[pick]], g.ty[S.use[pick]]);
    F.find_what[at] = 1;
  }
  const si = F.nsign++;
  F.sg_kind[si] = SIGN_REEDLINE;
  F.sg_pearl[si] = pick >= 0 ? F.nfind - 1 : -1;
}

// The kinds of the rest of the count, drawn by the mix: S.kplan, S.nplan.
function plan_kinds(S, F, count) {
  kind_weights(S, S.kw);
  S.nplan = 0;
  for (let i = 0; i < count - F.nfind; i++) {
    const k = hold_roulette(S.kw, FIND_KINDS, hold_u_si(S.h0, 'kind', i));
    if (k >= 0) S.kplan[S.nplan++] = k;
  }
}

function plan_remove(S, at) {
  for (let i = at; i < S.nplan - 1; i++) S.kplan[i] = S.kplan[i + 1];
  S.nplan--;
}

function plan_find(S, kind) {
  for (let i = 0; i < S.nplan; i++) {
    if (S.kplan[i] === kind) return i;
  }
  return -1;
}

// The slots take their kind off the plan, in order, while the count is not reached; a slot whose kind the plan has no more of stays bare.
function slot_finds(S, F, count) {
  const CT = S.CT;
  for (let i = 0; i < S.nslot_t && F.nfind < count; i++) {
    const s = S.slot_t[i];
    const kind = slot_kind(S, CT.slot_k[s]);
    const at = plan_find(S, kind);
    if (at < 0 || find_apart(S, F, CT.slot_x[s], CT.slot_y[s], 1) === 0) continue;
    plan_remove(S, at);
    const f = find_add(S, F, kind, CT.slot_x[s], CT.slot_y[s]);
    F.find_spot[f] = CT.slot_spot[s];
  }
}

// The rest: the plan's kinds, then draws by what supply is left.
function fill_finds(S, F, count) {
  for (let guard = 0; F.nfind < count && guard < FIND_GUARD; guard++) {
    let k;
    if (S.nplan > 0) {
      k = S.kplan[0];
      plan_remove(S, 0);
    } else {
      kind_weights(S, S.kw);
      k = hold_roulette(S.kw, FIND_KINDS, hold_u_si(S.h0, 'kind', 100 + guard));
    }
    if (k < 0) break;
    find_take(S, F, k, GUARD_TAGS[guard], -1);
  }
}

function has_kind(F, kind) {
  for (let i = 0; i < F.nfind; i++) {
    if (F.find_kind[i] === kind) return true;
  }
  return false;
}

// A start's guarantees: a stone in reach and a pod (the page's ensureCharge reads the stone; findSlotFor lays a pod that comes to the
// cell on the pod slot); a tile of the whole ground when the pools have none.
function start_finds(S, F) {
  const kinds = Int8Array.of(FIND_STONE, FIND_POD);
  for (let j = 0; j < kinds.length; j++) {
    if (has_kind(F, kinds[j])) continue;
    let f = find_take(S, F, kinds[j], START_TAGS[j], -1);
    if (f < 0) {
      const g = S.ground;
      let n = 0;
      for (let i = 0; i < g.tn; i++) {
        if (find_apart(S, F, g.tx[i], g.ty[i], 1) === 1) S.use[n++] = i;
      }
      const r = hold_roulette_ones(n, hold_u_ss(S.h0, 'start', FIND_WORDS[kinds[j]]));
      if (r >= 0) f = find_add(S, F, kinds[j], g.tx[S.use[r]], g.ty[S.use[r]]);
    }
    if (f >= 0) F.find_forced[f] = 1;
  }
}

export function place_finds(S, F, count) {
  slot_tiles(S);
  herd_pods(S, F);
  moss_hollow(S, F, count);
  pearl(S, F);
  plan_kinds(S, F, count);
  slot_finds(S, F, count);
  fill_finds(S, F, count);
  if (S.is_start === 1) start_finds(S, F);
}
