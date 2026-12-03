// The words of a habit that plays: the tell with her card, one of the four beats, the lost line. Each composer takes the status record
// (msg_a). Joined to their codes by ui/line-table.mjs.
// Pure: strings in, strings out.
import {
  WORD_TELL_SLEEP, WORD_BEAT_SLEEP, WORD_LOST, WORD_NAME_SLEEP, WORD_CARD_JOIN, WORD_CARD_STILL, WORD_CARD_KNOWN, WORD_WANT_SLEEP,
  WORD_NOTE_STILL, WORD_NOTE_ASLEEP, WORD_NOTE_RANGE, WORD_NOTE_GAVE, WORD_NOTE_SHAPE_STILL, WORD_NOTE_SHAPE_SLEEP, WORD_NOTE_FIRST,
  WORD_NOTE_SIGHTING, WORD_NOTE_STIRRED, WORD_NOTE_SAMPLE, WORD_NOTE_NO_ROOM,
} from '../data/habit-words.mjs';
import {
  WANT_KNOWN, HAB_SLEEP, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_B_HAB, NOTE_B_ASLEEP, NOTE_B_RANGE, NOTE_B_GIVES, NOTE_B_FIRST,
  NOTE_B_SIGHTING, NOTE_B_STIRRED, NOTE_B_ITEM, NOTE_B_NO_ROOM,
} from '../data/habit.mjs';
import { loika_name } from '../data/loika-names.mjs';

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

// What a note says it gave: the word of the one thing given (the reference's roomWord: for the sleep habit where she goes is the card's
// "where she goes at first light"), else the shape of her, which a far note never claims more than.
function note_said(gives, hab) {
  if (gives === 0) return hab === HAB_SLEEP ? WORD_NOTE_SHAPE_SLEEP : WORD_NOTE_SHAPE_STILL;
  if (gives === GOT_PLACE && hab === HAB_SLEEP) return WORD_WANT_SLEEP[2];
  return WORD_NOTE_GAVE[gives === GOT_COAT ? 0 : gives === GOT_FACE ? 1 : 2];
}

// The tail of a note's line: the Data it gave, that she is stirring, the keepsake it left or that the satchel was full.
function note_tail(parts) {
  const item = (parts >> NOTE_B_ITEM) & 3;
  let tail = '';
  if (((parts >> NOTE_B_FIRST) & 1) === 1) tail += WORD_NOTE_FIRST;
  else if (((parts >> NOTE_B_SIGHTING) & 1) === 1) tail += WORD_NOTE_SIGHTING;
  if (((parts >> NOTE_B_STIRRED) & 1) === 1) tail += WORD_NOTE_STIRRED;
  if (item !== 0) tail += WORD_NOTE_SAMPLE[item];
  if (((parts >> NOTE_B_NO_ROOM) & 1) === 1) tail += WORD_CARD_JOIN + WORD_NOTE_NO_ROOM;
  return tail;
}

// A note: "<name> · <what she does> · <range> · <what it gave>" then the tail (the reference's WORDS.habit.noted). What she does is the
// habit in play, a sleeper's "asleep, curled up", or the plain sight.
export function habit_note_line(status) {
  const parts = status.msg_b;
  const hab = (parts >> NOTE_B_HAB) & 3;
  const does = ((parts >> NOTE_B_ASLEEP) & 1) === 1 ? WORD_NOTE_ASLEEP : hab === HAB_SLEEP ? WORD_NAME_SLEEP : WORD_NOTE_STILL;
  const said = note_said((parts >> NOTE_B_GIVES) & 7, hab);
  return loika_name(status.names, status.msg_a) + WORD_CARD_JOIN + does + WORD_CARD_JOIN + WORD_NOTE_RANGE[(parts >> NOTE_B_RANGE) & 3] +
    WORD_CARD_JOIN + said + note_tail(parts);
}
