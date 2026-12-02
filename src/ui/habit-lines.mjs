// The words of a habit that plays: the tell with her card, one of the four beats, the lost line. Each composer takes the status record
// (msg_a). Joined to their codes by ui/line-table.mjs.
// Pure: strings in, strings out.
import {
  WORD_TELL_SLEEP, WORD_BEAT_SLEEP, WORD_LOST, WORD_NAME_SLEEP, WORD_CARD_JOIN, WORD_CARD_STILL, WORD_CARD_KNOWN, WORD_WANT_SLEEP,
} from '../data/habit-words.mjs';
import { WANT_KNOWN } from '../data/habit.mjs';

// The card of the sleep habit: "curling up to sleep · still to learn: her coat", or "curling up to sleep · learned".
export function habit_card(want) {
  if (want >= WANT_KNOWN) return WORD_NAME_SLEEP + WORD_CARD_KNOWN;
  return WORD_NAME_SLEEP + WORD_CARD_JOIN + WORD_CARD_STILL + WORD_WANT_SLEEP[want];
}

export function habit_tell_line(st) {
  return WORD_TELL_SLEEP + WORD_CARD_JOIN + habit_card(st.msg_a);
}

export function habit_beat_line(st) {
  return WORD_BEAT_SLEEP[st.msg_a];
}

export function habit_lost_line() {
  return WORD_LOST;
}
