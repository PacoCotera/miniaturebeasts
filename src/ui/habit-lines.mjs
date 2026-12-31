// The words of a habit that plays: the tell with her card, one of the four beats, the lost line. Each composer takes the status record
// (msg_a; msg_b is the habit). Joined to their codes by ui/line-table.mjs.
// Pure: strings in, strings out.
import {
  WORD_TELL, WORD_TELL_NAMED, WORD_TELL_LEAD, WORD_BEAT, WORD_LOST, WORD_NAME, WORD_SHAPE, WORD_CARD_JOIN, WORD_CARD_STILL, WORD_CARD_KNOWN,
  WORD_TELL_KEEP, WORD_TELL_NEAR, WORD_KEPT_WILD, WORD_TELL_FIRST, WORD_TELL_FIRST_NAMED, WORD_PLACE_SAID, WORD_NOTE_SAMPLE_OWN,
  WORD_WANT_SLEEP, WORD_NOTE_ASLEEP, WORD_NOTE_RANGE, WORD_NOTE_GAVE, WORD_NOTE_FIRST,
  WORD_NOTE_SIGHTING, WORD_NOTE_STIRRED, WORD_NOTE_SAMPLE, WORD_NOTE_NO_ROOM, WORD_BEAT_TAKES_HER,
} from '../data/habit-words.mjs';
import {
  HAB_SLEEP, HAB_N, HAB_NONE, TELL_FIRST_STOP, habit_row, item_noun, RANGE_MID, RANGE_FAR, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_B_HAB,
  NOTE_B_ASLEEP, NOTE_B_RANGE, NOTE_B_GIVES, NOTE_B_FIRST,
  NOTE_B_SIGHTING, NOTE_B_STIRRED, NOTE_B_ITEM, NOTE_B_NO_ROOM, ROW_NAP, BEATS,
} from '../data/habit.mjs';
import { BEAT_TAKES_HER } from '../data/nap.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { KEEP_TELL_KIND_SHIFT, KEEP_TELL_WHO_SHIFT, KEEP_SAY_FIRST } from '../data/ease.mjs';
import { WORD_EASE_SAY, WORD_KEPT_LEAD, WORD_KEPT_SAY } from '../data/ease-words.mjs';
import { EASE_SAY_STIRRED, EASE_SAY_CALMED_FIRST } from '../data/ease.mjs';
import { WORD_CALM_KEEPS } from '../data/partner-words.mjs';
import { LOG_NOTE_OF_HAB, LOG_NOTE_MID, LOG_NOTE_GAVE } from '../data/log.mjs';
import { WORD_LOG_NOTE, WORD_LOG_NEAR, WORD_LOG_FIND, WORD_LOG_ITEM } from '../data/log-words.mjs';

// The tell's card of the habit `hab`: its name, or "curling up to sleep · learned" once nothing is left. What is still to learn never rides
// on the tell (it stays on her page and in the note after). If a habit ever outgrows the message box, its name is cut, never the ask.
export function habit_card(missing, hab) {
  return missing === 0 ? WORD_NAME[hab] + WORD_CARD_KNOWN : WORD_NAME[hab];
}

// A hold that ended on a tell names whose habit began, or what she did that is no habit (KEEP_SAY_):
// "Kept still · Stump · curling up to sleep", or "· a wild Loika · ..." with no name
// (msg_b: the habit's row, her kind and her id + 1, data/ease.mjs KEEP_TELL_*).
export function keep_tell_line(st) {
  const who = (st.msg_b >> KEEP_TELL_WHO_SHIFT) - 1;
  const kind = (st.msg_b >> KEEP_TELL_KIND_SHIFT) & 31;
  const name = who >= 0 && st.names[who] !== 0 ? loika_name(st.names, who) : WORD_KEPT_WILD + WORD_SPECIES[kind];
  const row = st.msg_b & 31;
  return WORD_KEPT_LEAD + name + WORD_CARD_JOIN + (row >= KEEP_SAY_FIRST ? WORD_KEPT_SAY[row - KEEP_SAY_FIRST] : WORD_NAME[row]);
}

// A sleeper's card (the reference's habCard with its asleep name): "asleep, curled up · still to learn: her coat".
export function habit_card_asleep(want) {
  return WORD_NOTE_ASLEEP + WORD_CARD_JOIN + WORD_CARD_STILL + WORD_WANT_SLEEP[want];
}

// The tell and a beat of the habit in the status record's msg_b (data/habit.mjs HAB_*; the tell's carries TELL_FIRST_STOP too).
// msg_a: what is still to learn (the low three bits) and who told (her id + 1, above them; 0 for none): a name he knows opens the line.
export function habit_tell_line(st) {
  const missing = st.msg_a & 7;
  const who = (st.msg_a >> 3) - 1;
  // said once, with the tell, while there is still something to learn and she is in the picture (out of it the top line leads)
  const keep = missing !== 0 ? WORD_CARD_JOIN + (st.tell_away !== 1 ? WORD_TELL_KEEP : WORD_TELL_NEAR) : '';
  const named = who >= 0 && st.names[who] !== 0;
  const row = st.msg_b & ~TELL_FIRST_STOP;
  const first = (st.msg_b & TELL_FIRST_STOP) !== 0;
  const said = first ? WORD_TELL_FIRST : WORD_TELL[row];
  const said_named = first ? WORD_TELL_FIRST_NAMED : WORD_TELL_NAMED[row];
  const tell = named ? WORD_TELL_LEAD[row] + loika_name(st.names, who) + said_named : said;
  return tell + WORD_CARD_JOIN + habit_card(missing, row) + keep;
}

// msg_a: the beat (the low three bits) and who it is about (her id + 1, above them), as the tell's.
export function habit_beat_line(st) {
  const row = st.msg_b & ~BEAT_TAKES_HER;
  const line = WORD_BEAT[row][st.msg_a & 7];
  return (st.msg_b & BEAT_TAKES_HER) !== 0 && row === ROW_NAP && (st.msg_a & 7) === BEATS - 1 ? line + WORD_BEAT_TAKES_HER : line;
}

export function habit_lost_line() {
  return WORD_LOST;
}

// What her ease did in sight: her name and what followed, or the whole line of one the Station has not named (msg_a her id, msg_b the
// EASE_SAY_ code). The sleeper's line says no name.
export function ease_say_line(st) {
  const row = WORD_EASE_SAY[st.msg_b];
  if (st.msg_b === EASE_SAY_STIRRED) return row[1];
  const line = st.names[st.msg_a] === 0 ? row[1] : loika_name(st.names, st.msg_a) + row[0];
  return st.msg_b === EASE_SAY_CALMED_FIRST ? line + ' ' + st.pt_name + WORD_CALM_KEEPS : line;
}

// What a note says it gave: the word of the one thing given (the reference's roomWord: for the sleep habit where she goes is the card's
// "where she goes at first light"), else the shape of her, which a far note never claims more than.
function note_said(gives, hab) {
  if (gives === 0) return WORD_SHAPE[hab];
  if (gives === GOT_PLACE && WORD_PLACE_SAID[hab] !== '') return WORD_PLACE_SAID[hab];
  return WORD_NOTE_GAVE[gives === GOT_COAT ? 0 : gives === GOT_FACE ? 1 : 2];
}

// The tail of a note's line: the Data it gave, that she is stirring, the keepsake it left (in her habit's own noun when it has one),
// or that the satchel was full.
function note_tail(parts, kind, row) {
  const item = (parts >> NOTE_B_ITEM) & 7;
  let tail = '';
  if (((parts >> NOTE_B_FIRST) & 1) === 1) tail += WORD_NOTE_FIRST;
  else if (((parts >> NOTE_B_SIGHTING) & 1) === 1) tail += WORD_NOTE_SIGHTING;
  if (((parts >> NOTE_B_STIRRED) & 1) === 1) tail += WORD_NOTE_STIRRED;
  if (item !== 0) tail += WORD_NOTE_SAMPLE_OWN[row] !== '' ? WORD_NOTE_SAMPLE_OWN[row] : WORD_NOTE_SAMPLE[item_noun(kind, item)];
  if (((parts >> NOTE_B_NO_ROOM) & 1) === 1) tail += WORD_CARD_JOIN + WORD_NOTE_NO_ROOM;
  return tail;
}

// The Log's row of a far or mid note (the reference's WORDS.book.habit): "<name>, <what she did>, <range>: <what it said>." `kind` is the
// kind of the one it is about, which names her habits. The row keeps its detail (data/log.mjs LOG_NOTE_*); what it gave is what its range
// gives: where she goes from far, her coat from mid.
export function habit_log_line(name, detail, kind) {
  const bits = detail - 1;
  const hab = habit_row(kind, log_note_habit(bits));
  const mid = (bits & LOG_NOTE_MID) !== 0;
  const gives = (bits & LOG_NOTE_GAVE) === 0 ? 0 : mid ? GOT_COAT : GOT_PLACE;
  const range = WORD_NOTE_RANGE[mid ? RANGE_MID : RANGE_FAR];
  return name + WORD_LOG_NOTE[0] + WORD_NAME[hab] + WORD_LOG_NOTE[1] + range + WORD_LOG_NOTE[2] + note_said(gives, hab) + WORD_LOG_NOTE[3];
}

// The habit a Log row's detail says (data/log.mjs LOG_NOTE_OF_HAB): sleep, calm, shake, or a plain sight.
function log_note_habit(bits) {
  for (let hab = HAB_SLEEP; hab < HAB_N; hab++) if ((bits & LOG_NOTE_OF_HAB[hab]) !== 0) return hab;
  return HAB_NONE;
}

export function near_log_line(name) {
  return WORD_LOG_NEAR[0] + name + WORD_LOG_NEAR[1];
}

export function find_log_line(name, item, kind) {
  return name + WORD_LOG_FIND[0] + WORD_LOG_ITEM[item_noun(kind, item)] + WORD_LOG_FIND[1];
}

// A note: "<name> · <what she does> · <range> · <what it gave>" then the tail (the reference's WORDS.habit.noted). What she does is the
// habit in play, a sleeper's "asleep, curled up", or the plain sight.
export function habit_note_line(status) {
  const parts = status.msg_b;
  const kind = status.names[status.msg_a] >> 8;   // her kind is in her name's number
  const hab = habit_row(kind, (parts >> NOTE_B_HAB) & 3);
  const does = ((parts >> NOTE_B_ASLEEP) & 1) === 1 ? WORD_NOTE_ASLEEP : WORD_NAME[hab];
  const said = note_said((parts >> NOTE_B_GIVES) & 7, hab);
  return loika_name(status.names, status.msg_a) + WORD_CARD_JOIN + does + WORD_CARD_JOIN + WORD_NOTE_RANGE[(parts >> NOTE_B_RANGE) & 3] +
    WORD_CARD_JOIN + said + note_tail(parts, kind, hab);
}
