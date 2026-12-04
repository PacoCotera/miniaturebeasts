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

function prop_word(env, k) {
  return k < 0 ? CK_WORDS[-k - 1] : env.R.words[k];
}

// The port's content as the reference's record (the spots' copy is the plan's: the plan check holds it).
export function port_content(env, plan, out) {
  const ST = env.C.pl.ST;
  const view = { setProps: [], pieces: [], shelter: [], slots: [], roof: [], bare: [], patches: [], landmark: null };
  for (let i = 0; i < out.nprop; i++) {
    view.setProps.push({ kind: prop_word(env, out.prop_kind[i]), x: out.prop_x[i], y: out.prop_y[i], fam: FAM_WORD[out.prop_fam[i]],
      spot: ST.words[plan.id[out.prop_spot[i]]] });
  }
  for (let i = 0; i < out.npiece; i++) {
    view.pieces.push({ piece: 'heart-slab', x: out.piece_x[i], y: out.piece_y[i], w: out.piece_w[i],
      spot: ST.words[plan.id[out.piece_spot[i]]] });
  }
  for (let i = 0; i < out.nshelter; i++) view.shelter.push([out.shelter_x[i], out.shelter_y[i]]);
  for (let i = 0; i < out.nroof; i++) view.roof.push([out.roof_x[i], out.roof_y[i]]);
  for (let i = 0; i < out.nbare; i++) view.bare.push([out.bare_x[i], out.bare_y[i]]);
  for (let slot = 0; slot < out.nslot; slot++) {
    const i = out.slot_ord[slot];
    view.slots.push({ k: String.fromCharCode(out.slot_k[i]), x: out.slot_x[i], y: out.slot_y[i], spot: ST.words[plan.id[out.slot_spot[i]]],
      heart: out.slot_heart[i] === 1 });
  }
  for (let patch = 0; patch < out.npatch; patch++) {
    const tiles = [];
    for (let tile = 0; tile < out.patch_n[patch]; tile++) tiles.push([out.patch_tx[patch * PATCH_TILES + tile],
      out.patch_ty[patch * PATCH_TILES + tile]]);
    view.patches.push({ kind: PATCH_WORDS[out.patch_kind[patch]], rect: [out.patch_x[patch], out.patch_y[patch], out.patch_w[patch],
      out.patch_h[patch]], tiles });
  }
  if (out.lm_x >= 0) view.landmark = { x: out.lm_x, y: out.lm_y };
  return view;
}

function ref_content(content) {
  const copy = { ...content };
  delete copy.spots;
  return copy;
}

function content_diff(env, want, plan, out, what) {
  const difference = diff_record(ref_content(want), plan === null ? port_content(env, null, { ...out, nprop: 0, npiece: 0, nshelter: 0,
    nroof: 0,
    nbare: 0, nslot: 0, npatch: 0, lm_x: -1 }) : port_content(env, plan, out));
  return difference ? fail(`content of ${what}: ${difference.key}`, difference.index) : null;
}

function one(env, ref, seed, slot_x, slot_y, lay) {
  const plan = ref.places.planOf(seed, slot_x, slot_y);
  if (lay && plan !== null) lay_cell(env, ref.place.cellTerrain(seed, slot_x, slot_y), slot_x, slot_y);
  const cell_plan = land_plan(env.C, slot_x, slot_y);
  if (cell_plan !== null) land_content(cell_plan, seed, env.content);
  return content_diff(env, ref.places.contentOf(plan, seed), cell_plan, env.content, `${slot_x},${slot_y} on the ${lay ? "reference's"
    : "port's"} terrain`);
}

export function check_content(env, ref, seed, cells) {
  if (!env.content) env.content = land_content_new(env.R, env.C.pl.ST);
  for (const [slot_x, slot_y] of cells) {
    const laid = one(env, ref, seed, slot_x, slot_y, true);
    if (laid) return laid;
    env.C.pl.tags.fill(NaN);
    const unlaid = one(env, ref, seed, slot_x, slot_y, false);
    if (unlaid) return unlaid;
  }
  return null;
}
