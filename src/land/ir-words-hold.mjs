// What a cell holds, as the reference's words and lists (reference gen7/hold.mjs holdOf's record, the keys irOf copies into the IR): the
// hold's codes and typed arrays written as the baker's object: kinds, sides and names as words, a point as [x, y], a list in order. The
// words are written only here and in ir-words.mjs.
//   ir_hold_words(S)    the hold the record S (hold.mjs) left of its last cell: inner, names, openings, finds, spawns, landmarks, signs,
//                       traces, strikes, pieces, shelter, stamps, soft and ground (null when the cell has none)
import { SIDE_UP, SIDE_RIGHT, SIDE_DOWN, SIDE_LEFT } from './edge.mjs';
import { LM_WORDS, LM_NAME_WORDS } from './landmarks-k.mjs';
import { LIFE_KIND_NAMES, LIFE_GROUND_WORDS } from './life-k.mjs';
import { FIND_WORDS, SIGN_MOSS, SIGN_REEDLINE, SIGN_TRACKS, TRACE_WORDS, SIGN_FIND_CAP } from './hold-k.mjs';
import { STK_WORDS, ROLE_WORDS, SPOT_CELLS } from './plan-k.mjs';
import { PIECE_WORDS } from './content-k.mjs';
import { HOLD_INNER } from './hold.mjs';
import { LM_PROP_WORDS, LM_SLOT_WORDS } from './ir-k.mjs';

const SIDE_WORDS = [];
SIDE_WORDS[SIDE_UP] = 'N';
SIDE_WORDS[SIDE_RIGHT] = 'E';
SIDE_WORDS[SIDE_DOWN] = 'S';
SIDE_WORDS[SIDE_LEFT] = 'W';

function openings_words(S) {
  const list = [];
  for (let i = 0; i < S.O.n; i++) list.push({ side: SIDE_WORDS[S.O.side[i]], from: S.O.from[i], to: S.O.to[i], at: S.O.at[i] });
  return list;
}

function pairs(xs, ys, n) {
  const list = [];
  for (let i = 0; i < n; i++) list.push([xs[i], ys[i]]);
  return list;
}

function soft_words(S) {
  const scree = [];
  for (let i = 0; i < S.soft.nscree; i++) scree.push({ side: SIDE_WORDS[S.soft.sc_side[i]], ei: S.soft.sc_ei[i], s: S.soft.sc_s[i] });
  return { wade: pairs(S.soft.wade_x, S.soft.wade_y, S.soft.nwade), scree };
}

// The ids of the plan's spots, by their place in the plan.
function spot_ids(S) {
  const ids = [];
  if (S.plan !== null && S.has_content === 1) for (let i = 0; i < S.plan.ns; i++) ids.push(S.C.pl.ST.words[S.plan.id[i]]);
  return ids;
}

function finds_words(F, ids) {
  const list = [];
  for (let i = 0; i < F.nfind; i++) {
    const f = { x: F.find_x[i], y: F.find_y[i], kinds: [FIND_WORDS[F.find_kind[i]]], chance: 1 };
    if (F.find_herd[i] >= 0) f.herd = F.find_herd[i];
    if (F.find_hollow[i] >= 0) f.hollow = F.find_hollow[i];
    if (F.find_what[i] === 1) f.what = 'pearl';
    if (F.find_forced[i] === 1) f.forced = true;
    if (F.find_spot[i] >= 0) f.spot = ids[F.find_spot[i]];
    list.push(f);
  }
  return list;
}

function reedline_words(S, F, i) {
  const banks = [];
  for (let k = 0; k < S.reeds.n; k++) banks.push({ x: S.reeds.x[k], y: S.reeds.y[k], w: S.reeds.w[k], h: S.reeds.h[k] });
  return { kind: 'reedline', banks, pearl: F.sg_pearl[i] };
}

function moss_words(F, i) {
  const finds = [];
  for (let k = 0; k < F.sg_nf[i]; k++) finds.push(F.sg_f[i * SIGN_FIND_CAP + k]);
  return { kind: 'moss-hollow', x: F.sg_x[i], y: F.sg_y[i], r: 2, finds };
}

function tracks_words(F, i) {
  const path = [];
  for (let k = 0; k < F.sg_pn[i]; k++) path.push([F.path_x[F.sg_p0[i] + k], F.path_y[F.sg_p0[i] + k]]);
  return { kind: 'tracks', species: LIFE_KIND_NAMES[F.sg_sp[i]], path, to: [F.sg_tx[i], F.sg_ty[i]] };
}

function signs_words(S, F) {
  const list = [];
  for (let i = 0; i < F.nsign; i++) {
    const kind = F.sg_kind[i];
    if (kind === SIGN_MOSS) list.push(moss_words(F, i));
    else if (kind === SIGN_REEDLINE) list.push(reedline_words(S, F, i));
    else if (kind === SIGN_TRACKS) list.push(tracks_words(F, i));
  }
  return list;
}

// The plan's spots as the stamps the reference's contentOf copies.
function stamps_words(S, ids) {
  const P = S.plan;
  const list = [];
  for (let i = 0; i < (P === null ? 0 : P.ns); i++) {
    const at = i * SPOT_CELLS;
    const cells = [];
    for (let k = 0; k < P.nc[i]; k++) cells.push([P.c_x[at + k], P.c_y[at + k], String.fromCharCode(P.c_k[at + k])]);
    const seen = P.role[i] === 1 && P.tier[i] > 0 && P.seen_x[i] >= 0;
    list.push({
      id: ids[i], kind: STK_WORDS[P.kind[i]], role: ROLE_WORDS[P.role[i]], x: P.x[i], y: P.y[i], w: P.w[i], h: P.h[i],
      tier: P.tier[i] >= 0 ? P.tier[i] : undefined, entryDist: P.entry_dist[i], spineDist: P.spine_dist[i],
      seenFrom: seen ? [P.seen_x[i], P.seen_y[i]] : null, cells,
    });
  }
  return list;
}

function pieces_words(CT, ids) {
  const list = [];
  for (let i = 0; i < CT.npiece; i++) {
    list.push({ piece: PIECE_WORDS[0], x: CT.piece_x[i], y: CT.piece_y[i], w: CT.piece_w[i], spot: ids[CT.piece_spot[i]] });
  }
  return list;
}

function spawns_words(F) {
  const list = [];
  for (let i = 0; i < F.nspawn; i++) {
    list.push({ x: F.sp_x[i], y: F.sp_y[i], w: F.sp_w[i], h: F.sp_h[i], species: [LIFE_KIND_NAMES[F.sp_kind[i]]], count: F.sp_count[i] });
  }
  return list;
}

function landmarks_words(F) {
  if (F.nlm !== 1) return [];
  const kind = F.lm_kind;
  const name = LM_NAME_WORDS[kind][F.lm_name];
  return [{ kind: LM_WORDS[kind], name, label: name, prop: LM_PROP_WORDS[kind], slot: LM_SLOT_WORDS[kind], x: F.lm_x, y: F.lm_y }];
}

function marks_words(F) {
  const traces = [];
  for (let i = 0; i < F.ntrace; i++) traces.push({ kind: TRACE_WORDS[F.tr_kind[i]], x: F.tr_x[i], y: F.tr_y[i] });
  const strikes = [];
  for (let i = 0; i < F.nstrike; i++) {
    strikes.push({ x: F.st_x[i], y: F.st_y[i], age: F.st_age[i], glass: F.st_glass[i] === 1, read: false });
  }
  return { traces, strikes };
}

// The cell of a land that holds nothing (water that is no wide sea, past the realm's land): its ways in and its soft ground only.
function bare_words(S) {
  return {
    inner: { ...HOLD_INNER }, names: [], openings: openings_words(S), finds: [], spawns: [], landmarks: [], signs: [], traces: [],
    strikes: [], pieces: [], shelter: [], stamps: [], soft: soft_words(S), ground: null,
  };
}

export function ir_hold_words(S) {
  const out = bare_words(S);
  if (S.has_content === 0) return out;
  const F = S.F;
  const ids = spot_ids(S);
  const marks = marks_words(F);
  out.names = [S.name_lm >= 0 ? LM_NAME_WORDS[S.name_lm][S.name_i] : LIFE_GROUND_WORDS[S.name_i]];
  out.pieces = pieces_words(S.CT, ids);
  out.shelter = pairs(S.CT.shelter_x, S.CT.shelter_y, S.CT.nshelter);
  out.stamps = stamps_words(S, ids);
  out.finds = finds_words(F, ids);
  out.signs = signs_words(S, F);
  out.spawns = spawns_words(F);
  out.landmarks = landmarks_words(F);
  out.traces = marks.traces;
  out.strikes = marks.strikes;
  if (F.has_ground === 1) out.ground = { x: F.ground_x, y: F.ground_y };
  return out;
}
