// What a cell holds, as the reference's words and lists (reference gen7/hold.mjs holdOf's record, the keys irOf copies into the IR): the
// hold's codes and typed arrays written as the baker's object: kinds, sides and names as words, a point as [x, y], a list in order. The
// words are written only here and in ir-words.mjs.
//   ir_hold_words(hold)   the hold the record (hold.mjs) left of its last cell: inner, names, openings, finds, spawns, landmarks, signs,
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

function openings_words(hold) {
  const list = [];
  const open = hold.O;
  for (let i = 0; i < open.n; i++) list.push({ side: SIDE_WORDS[open.side[i]], from: open.from[i], to: open.to[i], at: open.at[i] });
  return list;
}

function pairs(xs, ys, count) {
  const list = [];
  for (let i = 0; i < count; i++) list.push([xs[i], ys[i]]);
  return list;
}

function soft_words(hold) {
  const scree = [];
  const soft = hold.soft;
  for (let i = 0; i < soft.nscree; i++) scree.push({ side: SIDE_WORDS[soft.sc_side[i]], ei: soft.sc_ei[i], s: soft.sc_s[i] });
  return { wade: pairs(soft.wade_x, soft.wade_y, soft.nwade), scree };
}

// The ids of the plan's spots, by their place in the plan.
function spot_ids(hold) {
  const ids = [];
  if (hold.plan !== null && hold.has_content === 1) for (let i = 0; i < hold.plan.ns; i++) ids.push(hold.C.pl.ST.words[hold.plan.id[i]]);
  return ids;
}

function finds_words(found, ids) {
  const list = [];
  for (let i = 0; i < found.nfind; i++) {
    const find = { x: found.find_x[i], y: found.find_y[i], kinds: [FIND_WORDS[found.find_kind[i]]], chance: 1 };
    if (found.find_herd[i] >= 0) find.herd = found.find_herd[i];
    if (found.find_hollow[i] >= 0) find.hollow = found.find_hollow[i];
    if (found.find_what[i] === 1) find.what = 'pearl';
    if (found.find_forced[i] === 1) find.forced = true;
    if (found.find_spot[i] >= 0) find.spot = ids[found.find_spot[i]];
    list.push(find);
  }
  return list;
}

function reedline_words(hold, found, i) {
  const banks = [];
  for (let k = 0; k < hold.reeds.n; k++) banks.push({ x: hold.reeds.x[k], y: hold.reeds.y[k], w: hold.reeds.w[k], h: hold.reeds.h[k] });
  return { kind: 'reedline', banks, pearl: found.sg_pearl[i] };
}

function moss_words(found, i) {
  const finds = [];
  for (let k = 0; k < found.sg_nf[i]; k++) finds.push(found.sg_f[i * SIGN_FIND_CAP + k]);
  return { kind: 'moss-hollow', x: found.sg_x[i], y: found.sg_y[i], r: 2, finds };
}

function tracks_words(found, i) {
  const path = [];
  for (let k = 0; k < found.sg_pn[i]; k++) path.push([found.path_x[found.sg_p0[i] + k], found.path_y[found.sg_p0[i] + k]]);
  return { kind: 'tracks', species: LIFE_KIND_NAMES[found.sg_sp[i]], path, to: [found.sg_tx[i], found.sg_ty[i]] };
}

function signs_words(hold, found) {
  const list = [];
  for (let i = 0; i < found.nsign; i++) {
    const kind = found.sg_kind[i];
    if (kind === SIGN_MOSS) list.push(moss_words(found, i));
    else if (kind === SIGN_REEDLINE) list.push(reedline_words(hold, found, i));
    else if (kind === SIGN_TRACKS) list.push(tracks_words(found, i));
  }
  return list;
}

// The plan's spots as the stamps the reference's contentOf copies.
function stamps_words(hold, ids) {
  const plan = hold.plan;
  const list = [];
  for (let i = 0; i < (plan === null ? 0 : plan.ns); i++) {
    const at = i * SPOT_CELLS;
    const cells = [];
    for (let k = 0; k < plan.nc[i]; k++) cells.push([plan.c_x[at + k], plan.c_y[at + k], String.fromCharCode(plan.c_k[at + k])]);
    const seen = plan.role[i] === 1 && plan.tier[i] > 0 && plan.seen_x[i] >= 0;
    list.push({
      id: ids[i], kind: STK_WORDS[plan.kind[i]], role: ROLE_WORDS[plan.role[i]], x: plan.x[i], y: plan.y[i], w: plan.w[i], h: plan.h[i],
      tier: plan.tier[i] >= 0 ? plan.tier[i] : undefined, entryDist: plan.entry_dist[i], spineDist: plan.spine_dist[i],
      seenFrom: seen ? [plan.seen_x[i], plan.seen_y[i]] : null, cells,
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

function spawns_words(found) {
  const list = [];
  for (let i = 0; i < found.nspawn; i++) {
    list.push({
      x: found.sp_x[i], y: found.sp_y[i], w: found.sp_w[i], h: found.sp_h[i], species: [LIFE_KIND_NAMES[found.sp_kind[i]]],
      count: found.sp_count[i],
    });
  }
  return list;
}

function landmarks_words(found) {
  if (found.nlm !== 1) return [];
  const kind = found.lm_kind;
  const name = LM_NAME_WORDS[kind][found.lm_name];
  return [{ kind: LM_WORDS[kind], name, label: name, prop: LM_PROP_WORDS[kind], slot: LM_SLOT_WORDS[kind], x: found.lm_x, y: found.lm_y }];
}

function marks_words(found) {
  const traces = [];
  for (let i = 0; i < found.ntrace; i++) traces.push({ kind: TRACE_WORDS[found.tr_kind[i]], x: found.tr_x[i], y: found.tr_y[i] });
  const strikes = [];
  for (let i = 0; i < found.nstrike; i++) {
    strikes.push({ x: found.st_x[i], y: found.st_y[i], age: found.st_age[i], glass: found.st_glass[i] === 1, read: false });
  }
  return { traces, strikes };
}

// The cell of a land that holds nothing (water that is no wide sea, past the realm's land): its ways in and its soft ground only.
function bare_words(hold) {
  return {
    inner: { ...HOLD_INNER }, names: [], openings: openings_words(hold), finds: [], spawns: [], landmarks: [], signs: [], traces: [],
    strikes: [], pieces: [], shelter: [], stamps: [], soft: soft_words(hold), ground: null,
  };
}

export function ir_hold_words(hold) {
  const out = bare_words(hold);
  if (hold.has_content === 0) return out;
  const found = hold.F;
  const ids = spot_ids(hold);
  const marks = marks_words(found);
  out.names = [hold.name_lm >= 0 ? LM_NAME_WORDS[hold.name_lm][hold.name_i] : LIFE_GROUND_WORDS[hold.name_i]];
  out.pieces = pieces_words(hold.CT, ids);
  out.shelter = pairs(hold.CT.shelter_x, hold.CT.shelter_y, hold.CT.nshelter);
  out.stamps = stamps_words(hold, ids);
  out.finds = finds_words(found, ids);
  out.signs = signs_words(hold, found);
  out.spawns = spawns_words(found);
  out.landmarks = landmarks_words(found);
  out.traces = marks.traces;
  out.strikes = marks.strikes;
  if (found.has_ground === 1) out.ground = { x: found.ground_x, y: found.ground_y };
  return out;
}
