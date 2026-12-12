// The words a cassette says: the card before it is taken (title, whose bed, one line a look, what ✓ does), the satchel's
// no-place answer and the take. The looks' words are the platform's (platform/cassettes.mjs) and wait in the record,
// st.cassettes. Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_CASSETTE_TITLE, WORD_CASSETTE_BY, WORD_CASSETTE_RARE_TITLE, WORD_CASSETTE_RARE_BY, WORD_CASSETTE_BY_CASE,
  WORD_CASSETTE_TAKE, WORD_CASSETTE_FULL, WORD_TOOK_CASSETTE,
  WORD_NIGHT_CASSETTE, WORD_CASSETTE_LIES,
} from '../data/cassette-words.mjs';
import { CASSETTE_LOOKS_MAX } from '../data/cassette.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { MID } from './text.mjs';
import { type_w, type_clean } from './type.mjs';

// The card's lines, in the order it says them: "A cassette", "by <Name>'s bed · one copy of each", one line a look, then what ✓ does.
export function cassette_card_lines(st) {
  const k = st.msg_a;
  const rare = st.cassettes.rare[k] === 1, by = rare ? WORD_CASSETTE_RARE_BY : WORD_CASSETTE_BY;
  const lines = [rare ? WORD_CASSETTE_RARE_TITLE : WORD_CASSETTE_TITLE, by[0] + loika_name(st.names, st.cassettes.owner[k]) + by[1]];
  for (let i = 0; i < st.cassettes.look_n[k]; i++) lines.push(st.cassettes.look_words[k * CASSETTE_LOOKS_MAX + i]);
  lines.push(WORD_CASSETTE_TAKE);
  return lines;
}

// The same card as one line, for what reads the message as a line (the replays).
export function cassette_card_text(st) {
  return cassette_card_lines(st).join(MID);
}

export function cassette_full() {
  return WORD_CASSETTE_FULL;
}

// The nightfall line for a cassette in the satchel: whose it is.
export function cassette_night(st) {
  return WORD_NIGHT_CASSETTE[0] + loika_name(st.names, st.cassettes.owner[st.msg_a]) + WORD_NIGHT_CASSETTE[1];
}

// The line when cassette `st.msg_a` comes to lie: whose bed it is by.
export function cassette_lies(st) {
  return WORD_CASSETTE_LIES[0] + loika_name(st.names, st.cassettes.owner[st.msg_a]) + WORD_CASSETTE_LIES[1];
}

export function cassette_took() {
  return WORD_TOOK_CASSETTE;
}

// The Case's box for a cassette in the satchel: its name ("A rare cassette" for the rare one).
export function cassette_case_name(rare) {
  return rare ? WORD_CASSETTE_RARE_TITLE : WORD_CASSETTE_TITLE;
}

// The two lines under the name, [first, second]: whose bed it is, then its looks, packed in order into lines of at most `room` screen
// pixels with a part never cut. The rare one says "by Gale's bed · one copy" and then its look; an ordinary one's lines leave out
// "one copy of each" (its card says it). A part that fits neither line is left out whole.
export function cassette_case_lines(cassettes, names, k, room) {
  const rare = cassettes.rare[k] === 1;
  const by = rare ? WORD_CASSETTE_RARE_BY : [WORD_CASSETTE_BY[0], WORD_CASSETTE_BY_CASE];
  const parts = [by[0] + loika_name(names, cassettes.owner[k]) + by[1]];
  for (let i = 0; i < cassettes.look_n[k]; i++) parts.push(cassettes.look_words[k * CASSETTE_LOOKS_MAX + i]);
  const lines = [];
  let line = '';
  for (const part of parts) {
    const joined = line === '' ? part : line + MID + part;
    if (line === '' || type_w(type_clean(joined), false, 2) <= room) line = joined;
    else { lines.push(line); line = part; }
  }
  lines.push(line);
  return [lines[0], lines.length > 1 ? lines[1] : ''];
}
