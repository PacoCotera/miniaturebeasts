// Every pick of a Loika's idle beat is a pure hash of the seed, her id and the action (the reference's rnd(...) of idleBeat, beatDueSet and
// beatTarget, index.html f901589 :3447-3497), so the same seed gives the same beats. Each is built a part at a time as rules/dice.mjs says;
// the reference's order of parts, and its tag, are kept. A pick of n is floor(draw * n / 2^32).
import {
  BEAT_REST, BEAT_REST_SPAN, BEAT_TRY, BEAT_TRY_SPAN, BEAT_GAP_MS, BEAT_GAP_SPAN_MS,
} from '../data/beat.mjs';
import { dice_start, dice_str, dice_int, dice_end, dice_draw_iiis, dice_pick_index } from './dice.mjs';

// rnd(seed, id, n, 'beatkind', count): which of the kinds she may do.
export function beat_hash_kind(seed, id, act, count, kinds) {
  return dice_pick_index(dice_end(dice_int(dice_str(dice_int(dice_int(dice_int(dice_start(), seed), id), act), 'beatkind'), count)), kinds);
}

// rnd(seed, id, n, 'beatrest'): the actions she rests after a beat ends.
export function beat_hash_rest(seed, id, act) {
  return BEAT_REST + dice_pick_index(dice_draw_iiis(seed, id, act, 'beatrest'), BEAT_REST_SPAN);
}

// rnd(seed, id, 'beat0'): the first try by the actions of a Loika with none kept, 3 to 5 actions on.
export function beat_hash_first(seed, id) {
  return BEAT_TRY + dice_pick_index(dice_end(dice_str(dice_int(dice_int(dice_start(), seed), id), 'beat0')), BEAT_TRY_SPAN);
}

// rnd(seed, id, n, 'beatgap'): the next try by the actions, 3 to 5 actions on.
export function beat_hash_next(seed, id, act) {
  return BEAT_TRY + dice_pick_index(dice_draw_iiis(seed, id, act, 'beatgap'), BEAT_TRY_SPAN);
}

// rnd(seed, id, n, 'beatdue', count): the ms to the next try by the clock, 4 to 7 s on.
export function beat_hash_due(seed, id, act, count) {
  const draw = dice_end(dice_int(dice_str(dice_int(dice_int(dice_int(dice_start(), seed), id), act), 'beatdue'), count));
  return BEAT_GAP_MS + dice_pick_index(draw, BEAT_GAP_SPAN_MS);
}

// The start of the draws that rank her plants: the hash of the seed and her id, which each plant's draw goes on from.
export function beat_hash_target_start(seed, id) {
  return dice_int(dice_int(dice_start(), seed), id);
}

// rnd(seed, id, plant x, plant y, stand x, stand y, 'beattgt'), going on from beat_hash_target_start: the draw that ranks a plant and
// the tile beside it, of which the lowest wins.
export function beat_hash_target(start, plant_x, plant_y, stand_x, stand_y) {
  const hash = dice_int(dice_int(dice_int(dice_int(start, plant_x), plant_y), stand_x), stand_y);
  return dice_end(dice_str(hash, 'beattgt'));
}
