// The hold: what the explorer carries. Three supplies capped at CAP each, the pods in the case (HOLD_PODS on tier 1) and the satchel of
// samples (state/hold.mjs holds its writers and queries; rules/note.mjs adds a keepsake through hold_keepsake_add). As the reference's
// addMat (tuning.mjs CAP) and habits.mjs sampleId.
import { CAP, HOLD_PODS, ITEM_HABIT_WORD, STACK, SATCHEL, LAND_MEADOWS } from '../data/hold.mjs';
import { item_noun } from '../data/habit.mjs';
import {
  hold_set_mat, hold_sample_put, hold_sample_set_atlas, hold_sample_set_whose, hold_stack_size, hold_stack_count,
} from '../state/hold.mjs';
import { roster_sp } from '../state/roster.mjs';
import { dice_draw_isis, dice_draw_isisi } from './dice.mjs';

// How much more of supply k fits.
function hold_mat_room(game, k) {
  return CAP - game.hold.mat[k];
}

// Puts n of supply k in, as many as fit; returns how many went in.
export function hold_mat_add(game, k, count) {
  const room = hold_mat_room(game, k);
  const got = count < room ? count : room;
  if (got > 0) hold_set_mat(game.hold, k, game.hold.mat[k] + got);
  return got;
}

// A free cradle in the case.
export function hold_pod_room(game) {
  return game.hold.pod_n < HOLD_PODS ? 1 : 0;
}

// The keepsake `item` that creature `id` leaves goes into the satchel (the reference's stackRoom, then the sample's push): one more
// of its kind fits when its stack is under STACK, or a free slot is left for a new kind. Returns 1 when it went in, 0 when there was no
// room (the keepsake then stays in the world).
export function hold_keepsake_add(game, id, item) {
  const stack = hold_stack_size(game.hold, item_noun(roster_sp(game.roster, id), item));
  if (stack > 0 ? stack >= STACK : hold_stack_count(game.hold) >= SATCHEL) return 0;
  const at = hold_sample_put(game.hold, item, id, hold_sample_id(game.trip.seed, id, item, game.trip.atlas));
  hold_sample_set_atlas(game.hold, at, game.trip.atlas);
  hold_sample_set_whose(game.hold, at, game.night.name_no[id], roster_sp(game.roster, id));
  return 1;
}

// The id of the sample a Loika leaves for her habit: the reference's hash(seed, 'sample', her id, the habit), fixed at the find (habits.mjs
// sampleId, before it is spelled in base 36).
// A sample of a land other than the Meadows takes the land's slot into the hash, so two lands' samples of one creature id differ; the
// Meadows' are what they always were.
export function hold_sample_id(seed, from, item, atlas = LAND_MEADOWS) {
  if (atlas !== LAND_MEADOWS) return dice_draw_isisi(seed, 'sample', from, ITEM_HABIT_WORD[item], atlas);
  return dice_draw_isis(seed, 'sample', from, ITEM_HABIT_WORD[item]);
}
