// The save record's part for her pages and the Log (format 17): the Log's rows, when and where each Loika was met, and where she was last
// seen. The same plain numbers as state/book.mjs and
// state/her.mjs, which state/restore-pages.mjs moves them from and to. A Loika's name is not here: the game cannot make one outside its
// table, so the record's order of who was met
// (named_id) is what replays it. Her last sighting keeps its place and its turn: the page says the place's word and whether it was today,
// and nothing reads where in the place she stood yet.
import { BOOK_MAX } from '../../data/log.mjs';
import { ID_MAX } from '../../data/night.mjs';

export function pages_new() {
  return {
    book_n: 0,
    book_kind: new Uint8Array(BOOK_MAX),
    book_day: new Int16Array(BOOK_MAX),
    book_turn: new Int16Array(BOOK_MAX),
    book_part: new Uint8Array(BOOK_MAX),
    book_land: new Uint8Array(BOOK_MAX),
    book_from: new Uint8Array(BOOK_MAX),
    book_who: new Int16Array(BOOK_MAX),
    her_day: new Int16Array(ID_MAX),
    her_turn: new Int16Array(ID_MAX),
    her_part: new Uint8Array(ID_MAX),
    her_land: new Uint8Array(ID_MAX),
    her_from: new Uint8Array(ID_MAX),
    seen_cell: new Int16Array(ID_MAX).fill(-1),
    seen_turn: new Int16Array(ID_MAX),
  };
}
