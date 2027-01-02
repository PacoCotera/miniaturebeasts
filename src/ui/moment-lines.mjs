// The words of a creature's meal and its settle (the reference's seek case and awardMoment): the kind's name between fixed ends, or
// "creature" while the Station has not identified the kind. Each composer takes the status record (msg_a the kind, msg_b as codes.mjs
// says). Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_MEAL_EATING, WORD_MEAL_ATE, WORD_MEAL_AWAY, WORD_DREW_EATING, WORD_DREW_AWAY, WORD_WHERE,
  WORD_SETTLED_PAID, WORD_SETTLED_FULL, WORD_SETTLED_POD,
} from '../data/ease-words.mjs';
import { WORD_ACT_TAG } from '../data/diet-words.mjs';
import { WORD_WCR_CREATURE } from '../data/wait-words.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { TAG_FULL } from '../data/diet.mjs';
import { SETTLED_FULL, SETTLED_NAME } from '../data/codes.mjs';
import { loika_name_of } from '../data/loika-names.mjs';

const KNOWN = 2;   // MSG_SETTLED's b carries the Data paid in its low bit, this flag, SETTLED_FULL and a bonded settler's name above them

export function kind_name(sp, known) {
  return known === 1 ? WORD_SPECIES[sp] : WORD_WCR_CREATURE;
}

export function meal_eating_line(st) {
  return WORD_MEAL_EATING[0] + kind_name(st.msg_a, st.msg_b) + WORD_MEAL_EATING[1];
}

export function meal_ate_line(st) {
  return WORD_MEAL_ATE[0] + kind_name(st.msg_a, st.msg_b) + WORD_MEAL_ATE[1];
}

export function meal_away_line(st) {
  return WORD_MEAL_AWAY + WORD_WHERE[st.msg_a];
}

export function drew_eating_line(st) {
  return WORD_DREW_EATING[0] + kind_name(st.msg_a, st.msg_b) + WORD_DREW_EATING[1];
}

export function drew_away_line(st) {
  return WORD_DREW_AWAY + WORD_WHERE[st.msg_a];
}

// A bonded settler's line (she is named, and her pod comes at nightfall): the Data when it was paid, the hold's tag when it is full.
function settled_pod_line(st, name) {
  const lead = (st.msg_b & 1) === 1 ? WORD_SETTLED_PAID[0] + 1 + WORD_SETTLED_POD[0] : '';
  return lead + name + WORD_SETTLED_POD[1] + ((st.msg_b & SETTLED_FULL) !== 0 ? WORD_ACT_TAG[TAG_FULL] : '');
}

export function settled_line(st) {
  const no = st.msg_b >> SETTLED_NAME;
  if (no > 0) return settled_pod_line(st, loika_name_of(no));
  const name = kind_name(st.msg_a, (st.msg_b & KNOWN) === 0 ? 0 : 1);
  const paid = st.msg_b & 1;
  if (paid === 1) return WORD_SETTLED_PAID[0] + paid + WORD_SETTLED_PAID[1] + name + WORD_SETTLED_PAID[2];
  return WORD_SETTLED_FULL[0] + name + WORD_SETTLED_FULL[1] + ((st.msg_b & SETTLED_FULL) !== 0 ? WORD_ACT_TAG[TAG_FULL] : '');
}
