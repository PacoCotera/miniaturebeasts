// The port's hold as the reference's record (rewrite-land-hold-2-3): what land_hold left in the record S, with the words the baker writes
// (the kinds' words, the sides', the landmarks' names), in the shape
// and key order the reference's holdOf makes, so the two compare whole.
//   port_hold_record(E, ref)    the record of the cell last held in E.S;
//     ref the reference's modules (its landmarks' prop and slot tables)
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT } from '../../src/land/edge.mjs';
import { LM_WORDS, LM_NAME_WORDS } from '../../src/land/landmarks-k.mjs';
import { LIFE_KIND_NAMES, LIFE_GROUND_WORDS } from '../../src/land/life-k.mjs';
import { FIND_WORDS, SIGN_MOSS, SIGN_REEDLINE, SIGN_TRACKS, TRACE_WORDS, SIGN_FIND_CAP } from '../../src/land/hold-k.mjs';
import { STK_WORDS, ROLE_WORDS } from '../../src/land/plan-k.mjs';
import { FAM_WORDS } from '../../src/land/decor-k.mjs';
import { CK_WORDS, PATCH_WORDS, PATCH_TILES } from '../../src/land/content-k.mjs';

const SIDE_WORD = { [SIDE_UP]: 'N', [SIDE_DOWN]: 'S', [SIDE_LEFT]: 'W', [SIDE_RIGHT]: 'E' };

function openings(state) {
  const list = [];
  for (let i = 0; i < state.O.n; i++) list.push({ side: SIDE_WORD[state.O.side[i]], from: state.O.from[i], to: state.O.to[i], at
    : state.O.at[i] });
  return list;
}

function finds(state, features, ids) {
  const list = [];
  for (let i = 0; i < features.nfind; i++) {
    const find = { x: features.find_x[i], y: features.find_y[i], kinds: [FIND_WORDS[features.find_kind[i]]], chance: 1 };
    if (features.find_herd[i] >= 0) find.herd = features.find_herd[i];
    if (features.find_hollow[i] >= 0) find.hollow = features.find_hollow[i];
    if (features.find_what[i] === 1) find.what = 'pearl';
    if (features.find_forced[i] === 1) find.forced = true;
    if (features.find_spot[i] >= 0) find.spot = ids[features.find_spot[i]];
    list.push(find);
  }
  return list;
}

function signs(state, features) {
  const list = [];
  for (let i = 0; i < features.nsign; i++) {
    if (features.sg_kind[i] === SIGN_MOSS) {
      const finds = [];
      for (let k = 0; k < features.sg_nf[i]; k++) finds.push(features.sg_f[i * SIGN_FIND_CAP + k]);
      list.push({ kind: 'moss-hollow', x: features.sg_x[i], y: features.sg_y[i], r: 2, finds });
    } else if (features.sg_kind[i] === SIGN_REEDLINE) {
      const banks = [];
      for (let k = 0; k < state.reeds.n; k++) banks.push({ x: state.reeds.x[k], y: state.reeds.y[k], w: state.reeds.w[k], h
        : state.reeds.h[k] });
      list.push({ kind: 'reedline', banks, pearl: features.sg_pearl[i] });
    } else if (features.sg_kind[i] === SIGN_TRACKS) {
      const path = [];
      for (let k = 0; k < features.sg_pn[i]; k++) path.push([features.path_x[features.sg_p0[i] + k], features.path_y[features.sg_p0[i]
        + k]]);
      list.push({ kind: 'tracks', species: LIFE_KIND_NAMES[features.sg_sp[i]], path, to: [features.sg_tx[i], features.sg_ty[i]] });
    }
  }
  return list;
}

function pairs(xs, ys, count) {
  const list = [];
  for (let i = 0; i < count; i++) list.push([xs[i], ys[i]]);
  return list;
}

// The plan's spots as the stamps the reference's contentOf copies: its `spots`.
function stamps(state, ids) {
  const plan = state.plan;
  const list = [];
  if (plan === null) return list;
  for (let i = 0; i < plan.ns; i++) {
    const at = i * 40;
    const cells = [];
    for (let k = 0; k < plan.nc[i]; k++) cells.push([plan.c_x[at + k], plan.c_y[at + k], String.fromCharCode(plan.c_k[at + k])]);
    list.push({
      id: ids[i], kind: STK_WORDS[plan.kind[i]], role: ROLE_WORDS[plan.role[i]], x: plan.x[i], y: plan.y[i], w: plan.w[i], h: plan.h[i],
      tier: plan.tier[i] >= 0 ? plan.tier[i] : undefined, entryDist: plan.entry_dist[i], spineDist: plan.spine_dist[i],
      seenFrom: plan.role[i] === 1 && plan.tier[i] > 0 && plan.seen_x[i] >= 0 ? [plan.seen_x[i], plan.seen_y[i]] : null, cells,
    });
  }
  return list;
}

function content_lists(state, ids) {
  const CT = state.CT;
  const out = { pieces: [], shelter: pairs(CT.shelter_x, CT.shelter_y, CT.nshelter), patches: [], setProps: [] };
  for (let i = 0; i < CT.npiece; i++) {
    out.pieces.push({ piece: 'heart-slab', x: CT.piece_x[i], y: CT.piece_y[i], w: CT.piece_w[i], spot: ids[CT.piece_spot[i]] });
  }
  for (let patch = 0; patch < CT.npatch; patch++) {
    const tiles = [];
    for (let tile = 0; tile < CT.patch_n[patch]; tile++) tiles.push([CT.patch_tx[patch * PATCH_TILES + tile],
      CT.patch_ty[patch * PATCH_TILES + tile]]);
    out.patches.push({ kind: PATCH_WORDS[CT.patch_kind[patch]], rect: [CT.patch_x[patch], CT.patch_y[patch], CT.patch_w[patch],
      CT.patch_h[patch]], tiles });
  }
  for (let i = 0; i < state.set.n; i++) {
    const k = state.set.kind[i];
    out.setProps.push({ kind: k < 0 ? CK_WORDS[-k - 1] : state.D.R.words[k], x: state.set.x[i], y: state.set.y[i], fam
      : FAM_WORDS[state.set.fam[i]],
      spot: ids[state.set.spot[i]] });
  }
  return out;
}

export function port_hold_record(env, ref) {
  const S = env.S;
  const F = S.F;
  const ids = [];
  if (S.plan !== null && S.has_content === 1) for (let i = 0; i < S.plan.ns; i++) ids.push(env.C.pl.ST.words[S.plan.id[i]]);
  const out = { inner: { x: 1, y: 1, w: 24, h: 28 }, names: [], openings: openings(S), finds: [], spawns: [], landmarks: [], signs: [],
    traces: [], strikes: [], pieces: [], setProps: [], shelter: [], stamps: [],
    soft: { wade: pairs(S.soft.wade_x, S.soft.wade_y, S.soft.nwade), scree: [] } };
  for (let i = 0; i < S.soft.nscree; i++) {
    out.soft.scree.push({ side: SIDE_WORD[S.soft.sc_side[i]], ei: S.soft.sc_ei[i], s: S.soft.sc_s[i] });
  }
  if (S.has_content === 0) return out;
  out.names = [S.name_lm >= 0 ? LM_NAME_WORDS[S.name_lm][S.name_i] : LIFE_GROUND_WORDS[S.name_i]];
  Object.assign(out, content_lists(S, ids), { stamps: stamps(S, ids), finds: finds(S, F, ids), signs: signs(S, F) });
  for (let i = 0; i < F.nspawn; i++) {
    const species = [LIFE_KIND_NAMES[F.sp_kind[i]]];
    out.spawns.push({ x: F.sp_x[i], y: F.sp_y[i], w: F.sp_w[i], h: F.sp_h[i], species, count: F.sp_count[i] });
  }
  if (F.nlm === 1) {
    const kind = LM_WORDS[F.lm_kind];
    const name = LM_NAME_WORDS[F.lm_kind][F.lm_name];
    out.landmarks.push({ kind, name, label: name, prop: ref.lm.LM_PROP[kind], slot: ref.lm.LM_SLOT[kind], x: F.lm_x, y: F.lm_y });
  }
  for (let i = 0; i < F.ntrace; i++) out.traces.push({ kind: TRACE_WORDS[F.tr_kind[i]], x: F.tr_x[i], y: F.tr_y[i] });
  for (let i = 0; i < F.nstrike; i++) {
    out.strikes.push({ x: F.st_x[i], y: F.st_y[i], age: F.st_age[i], glass: F.st_glass[i] === 1, read: false });
  }
  if (F.has_ground === 1) out.ground = { x: F.ground_x, y: F.ground_y };
  return out;
}
