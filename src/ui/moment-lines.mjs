// The words of a creature's meal and its settle (the reference's seek case and awardMoment): the kind's name between fixed ends, or
// "creature" while the Station has not identified the kind. Each composer takes the status record (msg_a the kind, msg_b as codes.mjs
// says). Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_MEAL_EATING, WORD_MEAL_ATE, WORD_MEAL_AWAY, WORD_DREW_EATING, WORD_DREW_AWAY, WORD_WHERE, WORD_SETTLED_PAID, WORD_SETTLED_FULL,
  WORD_NAP, WORD_NAP_POD, WORD_NAP_WOKEN, WORD_NAP_WOKEN_NAMED,
} from '../data/ease-words.mjs';
import { WORD_ACT_TAG } from '../data/diet-words.mjs';
import { WORD_WCR_CREATURE } from '../data/wait-words.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { TAG_FULL } from '../data/diet.mjs';

const KNOWN = 2;   // MSG_SETTLED's b carries the Data paid in its low bit and this flag above it

function kind_name(sp, known) {
  return known === 1 ? WORD_SPECIES[sp] : WORD_WCR_CREATURE;
}

// The name of the napper once she is named (msg_b's bits above the first, her name's number), else ''.
function nap_name(st) {
  return st.msg_b > 1 ? loika_name_of(st.msg_b >> 1) : '';
}

export function meal_eating_line(st) {
  return WORD_MEAL_EATING[0] + kind_name(st.msg_a, st.msg_b) + WORD_MEAL_EATING[1];
}

export function meal_ate_line(st) {
  return WORD_MEAL_ATE[0] + kind_name(st.msg_a, st.msg_b) + WORD_MEAL_ATE[1];
}

export function nap_line(st) {
  const name = nap_name(st);
  return name !== '' ? name + WORD_NAP[1] : WORD_NAP[0] + kind_name(st.msg_a, st.msg_b & 1) + WORD_NAP[1];
}

export function nap_pod_line(st) {
  const name = nap_name(st);
  return name !== '' ? name + WORD_NAP_POD[1] : WORD_NAP_POD[0] + kind_name(st.msg_a, st.msg_b & 1) + WORD_NAP_POD[1];
}

export function nap_woken_line(st) {
  const name = nap_name(st);
  if (name !== '') return WORD_NAP_WOKEN_NAMED + name + WORD_NAP_WOKEN[1];
  return WORD_NAP_WOKEN[0] + kind_name(st.msg_a, st.msg_b & 1) + WORD_NAP_WOKEN[1];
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

export function settled_line(st) {
  const name = kind_name(st.msg_a, (st.msg_b & KNOWN) === 0 ? 0 : 1);
  const paid = st.msg_b & 1;
  if (paid === 1) return WORD_SETTLED_PAID[0] + paid + WORD_SETTLED_PAID[1] + name + WORD_SETTLED_PAID[2];
  return WORD_SETTLED_FULL[0] + name + WORD_SETTLED_FULL[1] + WORD_ACT_TAG[TAG_FULL];
}
