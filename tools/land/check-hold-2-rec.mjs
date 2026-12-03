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

function openings(S) {
  const list = [];
  for (let i = 0; i < S.O.n; i++) list.push({ side: SIDE_WORD[S.O.side[i]], from: S.O.from[i], to: S.O.to[i], at: S.O.at[i] });
  return list;
}

function finds(S, F, ids) {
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

function signs(S, F) {
  const list = [];
  for (let i = 0; i < F.nsign; i++) {
    if (F.sg_kind[i] === SIGN_MOSS) {
      const finds = [];
      for (let k = 0; k < F.sg_nf[i]; k++) finds.push(F.sg_f[i * SIGN_FIND_CAP + k]);
      list.push({ kind: 'moss-hollow', x: F.sg_x[i], y: F.sg_y[i], r: 2, finds });
    } else if (F.sg_kind[i] === SIGN_REEDLINE) {
      const banks = [];
      for (let k = 0; k < S.reeds.n; k++) banks.push({ x: S.reeds.x[k], y: S.reeds.y[k], w: S.reeds.w[k], h: S.reeds.h[k] });
      list.push({ kind: 'reedline', banks, pearl: F.sg_pearl[i] });
    } else if (F.sg_kind[i] === SIGN_TRACKS) {
      const path = [];
      for (let k = 0; k < F.sg_pn[i]; k++) path.push([F.path_x[F.sg_p0[i] + k], F.path_y[F.sg_p0[i] + k]]);
      list.push({ kind: 'tracks', species: LIFE_KIND_NAMES[F.sg_sp[i]], path, to: [F.sg_tx[i], F.sg_ty[i]] });
    }
  }
  return list;
}

function pairs(xs, ys, n) {
  const list = [];
  for (let i = 0; i < n; i++) list.push([xs[i], ys[i]]);
  return list;
}

// The plan's spots as the stamps the reference's contentOf copies: its `spots`.
function stamps(S, ids) {
  const P = S.plan;
  const list = [];
  if (P === null) return list;
  for (let i = 0; i < P.ns; i++) {
    const at = i * 40;
    const cells = [];
    for (let k = 0; k < P.nc[i]; k++) cells.push([P.c_x[at + k], P.c_y[at + k], String.fromCharCode(P.c_k[at + k])]);
    list.push({
      id: ids[i], kind: STK_WORDS[P.kind[i]], role: ROLE_WORDS[P.role[i]], x: P.x[i], y: P.y[i], w: P.w[i], h: P.h[i],
      tier: P.tier[i] >= 0 ? P.tier[i] : undefined, entryDist: P.entry_dist[i], spineDist: P.spine_dist[i],
      seenFrom: P.role[i] === 1 && P.tier[i] > 0 && P.seen_x[i] >= 0 ? [P.seen_x[i], P.seen_y[i]] : null, cells,
    });
  }
  return list;
}

function content_lists(S, ids) {
  const CT = S.CT;
  const out = { pieces: [], shelter: pairs(CT.shelter_x, CT.shelter_y, CT.nshelter), patches: [], setProps: [] };
  for (let i = 0; i < CT.npiece; i++) {
    out.pieces.push({ piece: 'heart-slab', x: CT.piece_x[i], y: CT.piece_y[i], w: CT.piece_w[i], spot: ids[CT.piece_spot[i]] });
  }
  for (let p = 0; p < CT.npatch; p++) {
    const tiles = [];
    for (let t = 0; t < CT.patch_n[p]; t++) tiles.push([CT.patch_tx[p * PATCH_TILES + t], CT.patch_ty[p * PATCH_TILES + t]]);
    out.patches.push({ kind: PATCH_WORDS[CT.patch_kind[p]], rect: [CT.patch_x[p], CT.patch_y[p], CT.patch_w[p], CT.patch_h[p]], tiles });
  }
  for (let i = 0; i < S.set.n; i++) {
    const k = S.set.kind[i];
    out.setProps.push({ kind: k < 0 ? CK_WORDS[-k - 1] : S.D.R.words[k], x: S.set.x[i], y: S.set.y[i], fam: FAM_WORDS[S.set.fam[i]],
      spot: ids[S.set.spot[i]] });
  }
  return out;
}

export function port_hold_record(E, ref) {
  const S = E.S;
  const F = S.F;
  const ids = [];
  if (S.plan !== null && S.has_content === 1) for (let i = 0; i < S.plan.ns; i++) ids.push(E.C.pl.ST.words[S.plan.id[i]]);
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
