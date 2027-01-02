// The words the night adds to the message box: the lines of feeding, dusk and night on a fed day, first light and taking her up. Each
// composer takes the status record. Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_FED, WORD_FED_BED, WORD_BED_AT, WORD_BED_SIDE, WORD_DUSK_FED_ONE, WORD_DUSK_FED_MANY, WORD_DUSK_SETTLED, WORD_NIGHT_FED,
  WORD_NIGHT_FED_MANY, WORD_DUSK_KINDS, WORD_DUSK_KIND_ONE, WORD_NIGHT_KINDS,
  WORD_NIGHT_WOKEN, WORD_WOKE_SET, WORD_POD_OPENED, WORD_PODS_OPENED, WORD_TOOK_HER, WORD_POD_SHUT, WORD_TAKE_ASK, WORD_TAKE_LEAVE,
  WORD_CASE_FULL, WORD_CASE_FULL_HER, WORD_CASE_FULL_PLAIN, WORD_SWAP_ASK, WORD_SWAP_ROW, WORD_SWAP_LEAVE,
  WORD_SWAP_BACK, WORD_CHECK_SWAP, WORD_SWAPPED, WORD_SWAPPED_PLAIN,
} from '../data/night-words.mjs';
import { WORD_PUT_DONE, WORD_PUT_DONE_PLAIN, WORD_PUT_DOWN } from '../data/hold-words.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { HOLD_PODS, SWAP_PLAIN } from '../data/hold.mjs';
import { WORD_TEACH_FRUIT_LONG, WORD_TEACH_FRUIT_SHORT, TEACH_LONG_MAX } from '../data/diet-words.mjs';
import { MID } from './text.mjs';
import { loika_name, loika_name_of } from '../data/loika-names.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { a_kind } from './wait-lines.mjs';

// Who a pod is: the name she carries (`no`, 0 for none), else her kind (`sp`): "an Azkon".
export function pod_who(no, sp) {
  return no > 0 ? loika_name_of(no) : a_kind(WORD_SPECIES[sp]);
}

// The pod a line speaks of (pod_who_code in the message's b): not looked up in the land in play, a pod may come from another.
function msg_who(st) {
  return pod_who(st.msg_b & 0xffff, st.msg_b >>> 16);
}

// The fruit teaching line: the long form while it is at most TEACH_LONG_MAX letters, else the short one.
export function night_teach_fruit(st) {
  const name = loika_name(st.names, st.msg_a);
  const long = WORD_TEACH_FRUIT_LONG[0] + name + WORD_TEACH_FRUIT_LONG[1];
  return long.length <= TEACH_LONG_MAX ? long : name + WORD_TEACH_FRUIT_SHORT;
}

// The fed line; with a bed (msg_b above 0, rules/bed.mjs) it says her bed: the kind of haunt and the side of him.
export function night_fed(st) {
  if (st.msg_b === 0) return loika_name(st.names, st.msg_a) + WORD_FED;
  const bed = st.msg_b - 1;
  const where = WORD_BED_AT[bed >> 2] + WORD_FED_BED[1] + WORD_BED_SIDE[bed & 3];   // "in the tall grass" + " to the " + "south"
  return loika_name(st.names, st.msg_a) + WORD_FED_BED[0] + where + WORD_FED_BED[2];
}

export function night_dusk_fed(st) {
  // a kind that settles (the Tuikis) settled for him: rules/night.mjs sends the count 0 for it; any other ate his fruit, as a Loika does
  if (st.msg_b === 0) return WORD_DUSK_SETTLED[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_SETTLED[1];
  if (st.msg_b <= 1) return WORD_DUSK_FED_ONE[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_FED_ONE[1];
  return WORD_DUSK_FED_MANY[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_FED_MANY[1] + (st.msg_b - 1) + WORD_DUSK_FED_MANY[2] +
    (st.msg_b > 2 ? WORD_DUSK_FED_MANY[3] : '') + WORD_DUSK_FED_MANY[4];
}

// Dusk and night when the bonded ones are not all Loika, or are of more than one kind: no "Loika" in the line.
export function night_dusk_kinds(st) {
  if (st.msg_b <= 1) return WORD_DUSK_KIND_ONE[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_KIND_ONE[1];
  return WORD_DUSK_KINDS[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_KINDS[1] + (st.msg_b - 1) + WORD_DUSK_KINDS[2] +
    (st.msg_b > 2 ? WORD_DUSK_KINDS[3] : '') + WORD_DUSK_KINDS[4];
}

export function night_night_kinds(st) {
  return WORD_NIGHT_KINDS[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_KINDS[1] + st.msg_b + WORD_NIGHT_KINDS[2] +
    (st.msg_b > 1 ? WORD_NIGHT_KINDS[3] : '') + WORD_NIGHT_KINDS[4];
}

export function night_night_fed(st) {
  return WORD_NIGHT_FED[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_FED[1];
}

export function night_night_fed_more(st) {
  return WORD_NIGHT_FED_MANY[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_FED_MANY[1] + st.msg_b + WORD_NIGHT_FED_MANY[2] +
    (st.msg_b > 1 ? WORD_NIGHT_FED_MANY[3] : '') + WORD_NIGHT_FED_MANY[4];
}

export function night_night_woken(st) {
  return WORD_NIGHT_WOKEN[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_WOKEN[1];
}

export function night_woke_set(st) {
  return loika_name(st.names, st.msg_a) + WORD_WOKE_SET;
}

export function night_pod_opened(st) {
  const name = loika_name(st.names, st.msg_a);
  return st.msg_b === 0 ? name + WORD_POD_OPENED : name + WORD_PODS_OPENED[0] + st.msg_b + WORD_PODS_OPENED[1];
}

export function night_pod_shut(st) {
  return loika_name(st.names, st.msg_a) + WORD_POD_SHUT[0];
}

export function night_take_ask(st) {
  return WORD_TAKE_ASK[0] + msg_who(st) + WORD_TAKE_ASK[1] + MID + WORD_TAKE_LEAVE;
}

export function night_took_her(st) {
  return msg_who(st) + WORD_TOOK_HER[0];
}

// A pod in front and no free cradle (so every cradle is taken): hers names her (msg_a), a plain one (NO_LOIKA) stays where it is.
export function night_case_full(st) {
  const full = WORD_CASE_FULL[0] + HOLD_PODS + WORD_CASE_FULL[1] + HOLD_PODS + WORD_CASE_FULL[2];
  return full + MID + (st.msg_a === NO_LOIKA ? WORD_CASE_FULL_PLAIN : msg_who(st) + WORD_CASE_FULL_HER);
}

// A pod of the Case put down in front.
export function night_put_down(st) {
  return st.msg_a === NO_LOIKA ? WORD_PUT_DONE_PLAIN : msg_who(st) + WORD_PUT_DONE[0];
}

// The take-her-up question with the Case full: the question line; the rows under it are the screen's (swap_rows).
export function night_swap_ask(st) {
  return WORD_SWAP_ASK[0] + msg_who(st) + WORD_SWAP_ASK[1];
}

// The rows of that question: what goes down for each pod of the Case (`codes`: its swap row codes, SWAP_PLAIN if plain), then the way out.
export function night_swap_rows(codes) {
  const down = (code) => WORD_SWAP_ROW[0] + pod_who(code & 0xffff, (code >>> 16) & 0xff) + WORD_SWAP_ROW[1];
  return [...codes.map((code) => (code & SWAP_PLAIN ? WORD_PUT_DOWN : down(code))), WORD_SWAP_LEAVE];
}

// The foot while the question is open: on a pod's row ✓ Swap, ← leaves her; on the way out's row ✓ Leave her asleep alone.
export function night_swap_foot(st) {
  return st.swap_row < st.swap_n ? { ok: WORD_CHECK_SWAP, back: WORD_SWAP_BACK } : { ok: WORD_SWAP_LEAVE, back: '' };
}

// After a swap: 'Took <her> up · put down <name>' or '... the pod' (msg_a her who, msg_b the who of the pod put down, SWAP_PLAIN if plain).
export function night_swapped(st) {
  const down = st.msg_b & SWAP_PLAIN ? WORD_SWAPPED_PLAIN : pod_who(st.msg_b & 0xffff, st.msg_b >>> 16);
  return WORD_SWAPPED[0] + pod_who(st.msg_a & 0xffff, st.msg_a >>> 16) + WORD_SWAPPED[1] + down;
}
