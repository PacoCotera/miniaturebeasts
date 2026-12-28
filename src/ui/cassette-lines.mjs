// The words a cassette says: the card before it is taken (title, whose bed, one line a look, what ✓ does), the satchel's
// no-place answer and the take. The looks' words are the platform's (platform/cassettes.mjs) and wait in the record,
// st.cassettes. Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_CASSETTE_TITLE, WORD_CASSETTE_BY, WORD_CASSETTE_RARE_TITLE, WORD_CASSETTE_RARE_BY, WORD_CASSETTE_KIND, WORD_CASSETTE_PLACE,
  WORD_CASSETTE_PLACE_STOPS, WORD_CASSETTE_PLACE_STONE, WORD_CASSETTE_TAKE, WORD_CASSETTE_FULL, WORD_TOOK_CASSETTE,
  WORD_NIGHT_CASSETTE, WORD_CASSETTE_LIES,
} from '../data/cassette-words.mjs';
import { cassette_sp, cassette_spot, cassette_name_no } from '../state/cassette.mjs';
import { CASSETTE_SPOT_STONE } from '../data/cassette-kinds.mjs';
import { CASSETTE_LOOKS_MAX, CASSETTE_CARD_ROOM } from '../data/cassette.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { MID } from './text.mjs';
import { type_w, type_clean } from './type.mjs';

// The place cassette `k` lies, as the editor's words say it: "by Gale's bed", "by Apricot's bush", "where Apricot naps".
// Her name is the one the cassette keeps (names are per land).
export function cassette_place(cassettes, k) {
  return place_words(cassette_sp(k), cassette_spot(cassettes, k), cassette_name_no(cassettes, k));
}

function place_words(sp, spot, name_no) {
  const stops = spot === 1 && WORD_CASSETTE_PLACE_STOPS[sp] !== undefined;
  const stone = spot === CASSETTE_SPOT_STONE && WORD_CASSETTE_PLACE_STONE[sp] !== undefined;
  const words = stone ? WORD_CASSETTE_PLACE_STONE[sp] : stops ? WORD_CASSETTE_PLACE_STOPS[sp] : WORD_CASSETTE_PLACE[sp] ?? WORD_CASSETTE_PLACE[0];
  return words[0] + loika_name_of(name_no) + words[1];
}

// The title with the kind as its small second word: "A cassette · Untuva".
export function cassette_title(cassettes, k) {
  return (cassettes.rare[k] === 1 ? WORD_CASSETTE_RARE_TITLE : WORD_CASSETTE_TITLE) + MID + (WORD_CASSETTE_KIND[cassette_sp(k)] ?? '');
}

// The card's lines, in order: "A cassette · Untuva", "by <Name>'s bush · one copy of each", one line a look, then what ✓ does.
export function cassette_card_lines(st) {
  const k = st.msg_a;
  const rare = st.cassettes.rare[k] === 1;
  const tail = rare ? WORD_CASSETTE_RARE_BY : WORD_CASSETTE_BY;
  const place = cassette_place(st.cassettes, k);
  // the place line never cuts: when "place · one copy of each" does not fit the card, the tail stands on a line of its own ("\n")
  const by = type_w(type_clean(place + tail), false, 2) <= CASSETTE_CARD_ROOM ? place + tail : place + '\n' + tail.slice(MID.length);
  const lines = [cassette_title(st.cassettes, k), by];
  for (let i = 0; i < st.cassettes.look_n[k]; i++) lines.push(st.cassettes.look_words[k * CASSETTE_LOOKS_MAX + i]);
  lines.push(WORD_CASSETTE_TAKE);
  return lines;
}

// The same card as one line, for what reads the message as a line (the replays).
export function cassette_card_text(st) {
  return cassette_card_lines(st).join(MID).replace('\n', MID);
}

export function cassette_full() {
  return WORD_CASSETTE_FULL;
}

// The nightfall line for a cassette in the satchel: whose it is.
export function cassette_night(st) {
  return WORD_NIGHT_CASSETTE[0] + loika_name_of(cassette_name_no(st.cassettes, st.msg_a)) + WORD_NIGHT_CASSETTE[1];
}

// The line when cassette `st.msg_a` comes to lie: the place it is by.
export function cassette_lies(st) {
  return WORD_CASSETTE_LIES + cassette_place(st.cassettes, st.msg_a);
}

// The Log's row `i` for the cassette that lies by wild one `id` of its land: the cassette she owns there says the place. An old row (a
// cassette from before the owners were kept) finds none: it reads from the row's own kept name and that name's kind, a bed.
export function cassette_lies_of(game, i, name_no) {
  const cassettes = game.cassette, id = game.book.who[i];
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.owner[k] === id && cassettes.land[k] === game.book.atlas[i]) return WORD_CASSETTE_LIES + cassette_place(cassettes, k);
  }
  return WORD_CASSETTE_LIES + place_words(name_no >> 8, 0, name_no);
}

export function cassette_took() {
  return WORD_TOOK_CASSETTE;
}

// The Case's box for a cassette in the satchel: its name, with the kind (cassette_title).
export function cassette_case_name(cassettes, k) {
  return cassette_title(cassettes, k);
}

// The two lines under the name, [first, second]: whose bed it is, then its looks, packed in order into lines of at most `room` screen
// pixels with a part never cut. The rare one says "by Gale's bed · one copy" and then its look; an ordinary one's lines leave out
// "one copy of each" (its card says it). A part that fits neither line is left out whole.
export function cassette_case_lines(cassettes, k, room) {
  const rare = cassettes.rare[k] === 1;
  const parts = [cassette_place(cassettes, k) + (rare ? WORD_CASSETTE_RARE_BY : '')];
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
