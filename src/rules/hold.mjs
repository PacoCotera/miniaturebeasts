// The hold: what the explorer carries. Three supplies capped at CAP each, the pods in the case (HOLD_PODS on tier 1) and the satchel of
// samples (state/hold.mjs holds its writers and queries; no rule adds a sample yet: noting a habit is not built). As the reference's addMat
// (tuning.mjs CAP) and habits.mjs sampleId.
import { CAP, HOLD_PODS, ITEM_HABIT_WORD } from '../data/hold.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { dice_draw_isis } from './dice.mjs';

// How much more of supply k fits.
function hold_mat_room(g, k) {
  return CAP - g.hold.mat[k];
}

// Puts n of supply k in, as many as fit; returns how many went in.
export function hold_mat_add(g, k, n) {
  const room = hold_mat_room(g, k);
  const got = n < room ? n : room;
  if (got > 0) hold_set_mat(g.hold, k, g.hold.mat[k] + got);
  return got;
}

// A free cradle in the case.
export function hold_pod_room(g) {
  return g.hold.pod_n < HOLD_PODS ? 1 : 0;
}

// The id of the sample a Loika leaves for her habit: the reference's hash(seed, 'sample', her id, the habit), fixed at the find (habits.mjs
// sampleId, before it is spelled in base 36).
export function hold_sample_id(seed, from, item) {
  return dice_draw_isis(seed, 'sample', from, ITEM_HABIT_WORD[item]);
}
