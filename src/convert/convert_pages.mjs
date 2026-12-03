// The Log's rows, her met rows and her last sightings of an old save (format 17). The reference keeps a row of the Log with its sentence,
// the place's name and where it lies from the flag as words; the record
// keeps the codes of the words the game has (data/log.mjs, WORD_PARTS, WORD_LAND_NAME) and writes the sentence again. A row of a kind the
// Log has no words for yet (prints, a habit noted, crept near, a find)
// is dropped and counted; so is a row whose place or part is no word of the game's.
// Her met rows are `pages[id].met`; the reference's page also reads the Log's own met row when the page has none (drawHer :6833), so that
// row fills hers.
import { SAVE_ERR_FIELD, SAVE_ERR_SIZE, MAP_CELLS } from '../data/save-limits.mjs';
import { BOOK_MAX, BOOK_MET, BOOK_FED } from '../data/log.mjs';
import { ID_MAX } from '../data/night.mjs';
import { WORD_PARTS, WORD_LAND_NAME } from '../data/words.mjs';
import { WORD_LOG_AT_FLAG, WORD_LOG_WAYS, WORD_LOG_FROM_FLAG } from '../data/log-words.mjs';
import { scan_int, scan_fail, scan_add, scan_elems } from './scan.mjs';

const I16_MAX = 32767;
const KIND = { met: BOOK_MET, fed: BOOK_FED };
const FROM_WORDS = [WORD_LOG_AT_FLAG].concat(WORD_LOG_WAYS.map((way) => way + WORD_LOG_FROM_FLAG));   // by FROM_FLAG, FROM_NORTH ..

function is_object(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// The id of a creature as a key or a number, when the rewrite's table has room for it; else -1.
function id_of(v) {
  const n = typeof v === 'string' && /^[0-9]+$/.test(v) ? +v : v;
  return Number.isInteger(n) && n >= 0 && n < ID_MAX ? n : -1;
}

// The cell of a place as the reference keys it (a string of digits), when it is a cell of the map; else -1.
function cell_of(v) {
  const n = typeof v === 'string' && /^[0-9]+$/.test(v) ? +v : v;
  return Number.isInteger(n) && n >= 0 && n < MAP_CELLS ? n : -1;
}

// { day, turn, part, land, from } of a reference row (the Log's, or `pages[id].met`), or null when its part, place or flag is no word of
// the game's.
function when_where(sc, r) {
  const part = WORD_PARTS.indexOf(r.part);
  const land = WORD_LAND_NAME.indexOf(r.place);
  const from = FROM_WORDS.indexOf(r.from);
  if (part < 0 || land < 0 || from < 0) return null;
  return { day: scan_int(sc, r.d, 1, I16_MAX, 1), turn: scan_int(sc, r.t, 0, I16_MAX, 0), part, land, from };
}

function her_put(rec, id, w) {
  rec.her_day[id] = w.day;
  rec.her_turn[id] = w.turn;
  rec.her_part[id] = w.part;
  rec.her_land[id] = w.land;
  rec.her_from[id] = w.from;
}

// A row of the Log as { kind, who, w } when the Log has words for it (a kind it says, a place and a part of day it knows, her id), else null.
function book_row(sc, r) {
  const w = KIND[r.kind] === undefined ? null : when_where(sc, r);
  const who = id_of(r.id);
  return w === null || who < 0 ? null : { kind: KIND[r.kind], who, w };
}

function conv_book(sc, rec, book) {
  if (book === undefined) return;
  if (!Array.isArray(book)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const r of book) {
    if (!is_object(r)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const row = book_row(sc, r);
    if (row === null) { scan_add(sc, 'book[] (a row the Log has no words for)', 1); continue; }
    if (rec.book_n >= BOOK_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return; }
    const i = rec.book_n;
    rec.book_kind[i] = row.kind;
    rec.book_day[i] = row.w.day;
    rec.book_turn[i] = row.w.turn;
    rec.book_part[i] = row.w.part;
    rec.book_land[i] = row.w.land;
    rec.book_from[i] = row.w.from;
    rec.book_who[i] = row.who;
    rec.book_n += 1;
    if (row.kind === BOOK_MET && rec.her_day[row.who] === 0) her_put(rec, row.who, row.w);   // her page's own row, when she has none, is the Log's
  }
  scan_elems(sc, 'book[]', book, ['d', 'part', 'place', 'from', 'id', 'kind', 't']);
}

// `pages[id].met` of each Loika; the rest of a page is dropped and counted.
function conv_her(sc, rec, pages) {
  if (pages === undefined) return;
  if (!is_object(pages)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const key of Object.keys(pages)) {
    const id = id_of(key);
    if (id < 0) { scan_add(sc, 'pages{} (an id past the rewrite\'s table)', 1); continue; }
    const pg = pages[key];
    if (!is_object(pg)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    if (is_object(pg.met)) {
      const w = when_where(sc, pg.met);
      if (w === null) scan_add(sc, 'pages{}.met (a part or place the game has no word for)', 1); else her_put(rec, id, w);
    }
    scan_elems(sc, 'pages{}', [pg], ['met']);
  }
}

// `seenAt[id]`: the cell (a key string in the reference) and the world turn. Where she stood in it and her kind are dropped and counted.
function conv_seen(sc, rec, seen) {
  if (seen === undefined) return;
  if (!is_object(seen)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const key of Object.keys(seen)) {
    const id = id_of(key);
    const a = seen[key];
    if (!is_object(a)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const cell = cell_of(a.k);
    if (id < 0 || cell < 0) { scan_add(sc, 'seenAt{} (an id or a place the rewrite has no room for)', 1); continue; }
    rec.seen_cell[id] = cell;
    rec.seen_turn[id] = scan_int(sc, a.t, 0, I16_MAX, 0);
    scan_elems(sc, 'seenAt{}', [a], ['k', 't']);
  }
}

// Fills the Log's rows, her met rows and her last sightings of the record from the old save `s` (read by chain_run).
export function conv_pages(sc, rec, s) {
  conv_her(sc, rec, s.pages);
  conv_book(sc, rec, s.book);
  conv_seen(sc, rec, s.seenAt);
}
