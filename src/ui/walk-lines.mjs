// The message box's lines for the walk and the day, composed from the status record (rules/status.mjs) and the words by code
// (data/words.mjs): the Call's report of what lies in sight and the day's notes. Each takes (st, land): the status record and the place's
// word in lower case ("meadow"). Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import { WAY_CLOSE } from '../data/walk.mjs';
import {
  WORD_EXPLORED, WORD_NOTHING_LEFT, WORD_FRUIT, WORD_CLOSE_BY, WORD_WAY, WORD_PARTS, WORD_DUSK_NEWS, WORD_NIGHT_NEWS, WORD_NIGHT_PASSED,
  WORD_TURN_FRUIT, WORD_NUM, WORD_TURN_WHO, WORD_TURN_MOVED, WORD_TURN_SPREAD, WORD_TURN_STORM, WORD_TURN_PLACE, WORD_TURN_YOUNG,
  WORD_BLOCK_IS_THERE,
} from '../data/words.mjs';
import { a_kind } from './wait-lines.mjs';
import { WORD_SPECIES, WORD_SPECIES_PLURAL } from '../data/species-words.mjs';
import { WORD_DIET } from '../data/diet-words.mjs';
import { DIET_UNKNOWN } from '../data/diet.mjs';
import { MID, text_cap } from './text.mjs';

// "fruit north", "2 fruit close by": what is in sight to take and which way the nearest lies.
function fruit_phrase(count, way) {
  return (count === 1 ? WORD_FRUIT : count + ' ' + WORD_FRUIT) + ' ' + (way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[way]);
}

export function walk_call_fruit(st, land) {
  const phrase = fruit_phrase(st.msg_b >> 1, st.msg_a);
  return (st.msg_b & 1) ? text_cap(land) + MID + WORD_EXPLORED + MID + phrase : text_cap(phrase);
}

export function walk_call_none(st, land) {
  return text_cap(land) + MID + WORD_EXPLORED + MID + WORD_NOTHING_LEFT;
}

// Dusk and night say how far the next change is.
export function walk_dusk(st) {
  return WORD_DUSK_NEWS[0] + st.msg_a + WORD_DUSK_NEWS[1];
}

export function walk_night(st) {
  return WORD_NIGHT_NEWS[0] + st.msg_a + WORD_NIGHT_NEWS[1];
}

// A new day says the part it starts in.
export function walk_new_day(st) {
  return WORD_NIGHT_PASSED[0] + WORD_PARTS[st.msg_a] + WORD_NIGHT_PASSED[1];
}

// "The Loikas moved north." / "Unfamiliar creatures spread out.": a is the kind (-1 when it is not known), b the way (WAY_CLOSE: none).
export function walk_turn_moved(st) {
  const who = st.msg_a < 0 ? WORD_TURN_WHO[1] : WORD_TURN_WHO[0] + WORD_SPECIES_PLURAL[st.msg_a];
  return who + (st.msg_b === WAY_CLOSE ? WORD_TURN_SPREAD : WORD_TURN_MOVED[0] + WORD_WAY[st.msg_b] + WORD_TURN_MOVED[1]);
}

// "A storm charged stones in the meadows." / "The storm reached stones by the river.": a is the kind of place, b is 1 when it moved there.
export function walk_turn_storm(st) {
  return WORD_TURN_STORM[st.msg_b] + WORD_TURN_PLACE[st.msg_a] + WORD_TURN_STORM[2];
}

// "Young Loikas appeared in the woods.": a is the kind (-1 when it is not known), b the kind of place.
export function walk_turn_young(st) {
  const who = st.msg_a < 0 ? WORD_TURN_YOUNG[1] : WORD_SPECIES_PLURAL[st.msg_a];
  return WORD_TURN_YOUNG[0] + who + WORD_TURN_YOUNG[2] + WORD_TURN_PLACE[st.msg_b] + WORD_TURN_YOUNG[3];
}

export function walk_turn_fruit(st) {
  return st.msg_a === 1 ? WORD_TURN_FRUIT[0] : WORD_TURN_FRUIT[1] + (WORD_NUM[st.msg_a] || String(st.msg_a)) + WORD_TURN_FRUIT[2];
}

// A step into a wild creature (a Loika too: MSG_BLOCK_LOIKA): "An Untuva is there"; once the kind is known (b is its diet code), "An Untuva · eats fruit".
export function walk_block_creature(st) {
  const kind = text_cap(a_kind(WORD_SPECIES[st.msg_a]));
  return st.msg_b === DIET_UNKNOWN ? kind + WORD_BLOCK_IS_THERE : kind + WORD_DIET[st.msg_b];
}
