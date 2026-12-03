// The content part of the hold-1 checker (rewrite-land-hold-1-3): land_content (src/land/content.mjs) against the reference's contentOf
// (gen7/places.mjs:352), every list whole and in order, for each cell: with the reference's terrain laid into the port's cell cache, then
// with
// the port's own. A cell with no plan has the empty content on both sides.
import { land_plan } from '../../src/land/plan.mjs';
import { land_content, land_content_new } from '../../src/land/content.mjs';
import { CK_WORDS, PATCH_WORDS, PATCH_TILES } from '../../src/land/content-k.mjs';
import { diff_record } from './ref.mjs';
import { fail } from './check-terrain-1-util.mjs';
import { lay_cell } from './check-hold-1-plan.mjs';
import { FAM_ROCKS, FAM_STUMPS } from '../../src/land/decor-k.mjs';

const FAM_WORD = { [FAM_ROCKS]: 'rocks', [FAM_STUMPS]: 'stumps', 7: 'landmark' };

function prop_word(E, k) {
  return k < 0 ? CK_WORDS[-k - 1] : E.R.words[k];
}

// The port's content as the reference's record (the spots' copy is the plan's: the plan check holds it).
export function port_content(E, P, out) {
  const ST = E.C.pl.ST;
  const v = { setProps: [], pieces: [], shelter: [], slots: [], roof: [], bare: [], patches: [], landmark: null };
  for (let i = 0; i < out.nprop; i++) {
    v.setProps.push({ kind: prop_word(E, out.prop_kind[i]), x: out.prop_x[i], y: out.prop_y[i], fam: FAM_WORD[out.prop_fam[i]],
      spot: ST.words[P.id[out.prop_spot[i]]] });
  }
  for (let i = 0; i < out.npiece; i++) {
    v.pieces.push({ piece: 'heart-slab', x: out.piece_x[i], y: out.piece_y[i], w: out.piece_w[i],
      spot: ST.words[P.id[out.piece_spot[i]]] });
  }
  for (let i = 0; i < out.nshelter; i++) v.shelter.push([out.shelter_x[i], out.shelter_y[i]]);
  for (let i = 0; i < out.nroof; i++) v.roof.push([out.roof_x[i], out.roof_y[i]]);
  for (let i = 0; i < out.nbare; i++) v.bare.push([out.bare_x[i], out.bare_y[i]]);
  for (let n = 0; n < out.nslot; n++) {
    const i = out.slot_ord[n];
    v.slots.push({ k: String.fromCharCode(out.slot_k[i]), x: out.slot_x[i], y: out.slot_y[i], spot: ST.words[P.id[out.slot_spot[i]]],
      heart: out.slot_heart[i] === 1 });
  }
  for (let p = 0; p < out.npatch; p++) {
    const tiles = [];
    for (let t = 0; t < out.patch_n[p]; t++) tiles.push([out.patch_tx[p * PATCH_TILES + t], out.patch_ty[p * PATCH_TILES + t]]);
    v.patches.push({ kind: PATCH_WORDS[out.patch_kind[p]], rect: [out.patch_x[p], out.patch_y[p], out.patch_w[p], out.patch_h[p]], tiles });
  }
  if (out.lm_x >= 0) v.landmark = { x: out.lm_x, y: out.lm_y };
  return v;
}

function ref_content(c) {
  const r = { ...c };
  delete r.spots;
  return r;
}

function content_diff(E, want, P, out, what) {
  const d = diff_record(ref_content(want), P === null ? port_content(E, null, { ...out, nprop: 0, npiece: 0, nshelter: 0, nroof: 0,
    nbare: 0, nslot: 0, npatch: 0, lm_x: -1 }) : port_content(E, P, out));
  return d ? fail(`content of ${what}: ${d.key}`, d.index) : null;
}

function one(E, ref, seed, X, Y, lay) {
  const plan = ref.places.planOf(seed, X, Y);
  if (lay && plan !== null) lay_cell(E, ref.place.cellTerrain(seed, X, Y), X, Y);
  const P = land_plan(E.C, X, Y);
  if (P !== null) land_content(P, seed, E.content);
  return content_diff(E, ref.places.contentOf(plan, seed), P, E.content, `${X},${Y} on the ${lay ? "reference's" : "port's"} terrain`);
}

export function check_content(E, ref, seed, cells) {
  if (!E.content) E.content = land_content_new(E.R, E.C.pl.ST);
  for (const [X, Y] of cells) {
    const a = one(E, ref, seed, X, Y, true);
    if (a) return a;
    E.C.pl.tags.fill(NaN);
    const b = one(E, ref, seed, X, Y, false);
    if (b) return b;
  }
  return null;
}
