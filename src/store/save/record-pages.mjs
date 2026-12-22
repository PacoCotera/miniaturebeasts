// The save record's part for her pages and the Log (format 17): the Log's rows, when and where each Loika was met, and where she was last
// seen. Format 19 adds where she keeps (her_keep_*: the tile and the kind of the haunt she was read at, by her id and the part of day) and
// a prints row's own time (book_when). The same plain numbers as state/book.mjs and
// state/her.mjs, which state/restore-pages.mjs moves them from and to. A Loika's name is not here: the game cannot make one outside its
// table, so the record's order of who was met
// (named_id) is what replays it. Her last sighting keeps its place and its turn: the page says the place's word and whether it was today,
// and nothing reads where in the place she stood yet.
import { BOOK_MAX } from '../../data/log.mjs';
import { ID_MAX } from '../../data/night.mjs';
import { DAY_PART_N } from '../../data/day.mjs';
import { LAND_MEADOWS } from '../../data/save-limits.mjs';

export function pages_new() {
  return {
    book_n: 0,
    book_kind: new Uint8Array(BOOK_MAX),
    book_day: new Int16Array(BOOK_MAX),
    book_turn: new Int16Array(BOOK_MAX),
    book_part: new Uint8Array(BOOK_MAX),
    book_land: new Uint8Array(BOOK_MAX),
    book_atlas: new Uint8Array(BOOK_MAX).fill(LAND_MEADOWS),   // format 51: the land the row was written in (the atlas slot)
    book_name: new Uint16Array(BOOK_MAX),                       // format 51: her name's number (the kind in the high byte) when it was written
    book_from: new Uint8Array(BOOK_MAX),
    book_who: new Int16Array(BOOK_MAX),
    book_when: new Uint8Array(BOOK_MAX),
    her_keep_x: new Uint8Array(ID_MAX * DAY_PART_N),
    her_keep_y: new Uint8Array(ID_MAX * DAY_PART_N),
    her_keep_k: new Uint8Array(ID_MAX * DAY_PART_N),
    her_day: new Int16Array(ID_MAX),
    her_turn: new Int16Array(ID_MAX),
    her_part: new Uint8Array(ID_MAX),
    her_land: new Uint8Array(ID_MAX),
    her_from: new Uint8Array(ID_MAX),
    seen_cell: new Int16Array(ID_MAX).fill(-1),
    seen_turn: new Int16Array(ID_MAX),
    seen_tile: new Int16Array(ID_MAX).fill(-1),   // format 22: the tile she stood on, y * 256 + x, -1 for none
    keep_cell: new Int16Array(ID_MAX).fill(-1),   // format 30: the place her haunts lie in, -1 for none
    last_tile: new Int16Array(ID_MAX).fill(-1),   // format 36: the tile she was last seen on (y * 256 + x), kept if she leaves it; -1 none
    her_follow: new Int16Array(1).fill(-1),       // format 36: the Loika the goal follows, -1 for none
    her_sharp: new Int16Array(2),                 // format 45: the game day of the last sharpening with Data and how many that day had
    looks: new Uint8Array(ID_MAX),                // format 37: whether she shows the saddle (LOOKS_*), unknown until asked
    bed_seen: new Uint8Array(ID_MAX),             // format 39: 1 once he saw her at her bed from dusk on (her page keeps a row for it)
  };
}
