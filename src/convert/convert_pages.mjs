// The Log's rows, her met rows and her last sightings of an old save (format 17). The reference keeps a row of the Log with its sentence,
// the place's name and where it lies from the flag as words; the record
// keeps the codes of the words the game has (data/log.mjs, WORD_PARTS, WORD_LAND_NAME) and writes the sentence again; a prints row keeps
// the time its
// sentence says (book_when). A row of a kind the
// Log has no words for yet (a habit noted, crept near, a find)
// is dropped and counted; so is a row whose place or part is no word of the game's. Her page's haunts (`pages[id][part]`, where she keeps)
// are the record's her_keep_*.
// Her met rows are `pages[id].met`; the reference's page also reads the Log's own met row when the page has none (drawHer :6833), so that
// row fills hers.
import { SAVE_ERR_FIELD, MAP_CELLS } from '../data/save-limits.mjs';
import { BOOK_MAX, BOOK_PRINTS, BOOK_MET, BOOK_FED } from '../data/log.mjs';
import { WORD_PRINTS_WAS_HERE, WORD_PRINTS_WHEN, WORD_PRINTS_WHEN_YDAY, WORD_LOG_PRINTS } from '../data/prints-words.mjs';
import { ID_MAX } from '../data/night.mjs';
import { WORD_PARTS, WORD_LAND_NAME } from '../data/words.mjs';
import { WORD_LOG_AT_FLAG, WORD_LOG_WAYS, WORD_LOG_FROM_FLAG } from '../data/log-words.mjs';
import { HINT_REED, HINT_SHORE, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_BED } from '../data/diet.mjs';
import { scan_int, scan_fail, scan_add, scan_keys, scan_elems } from './scan.mjs';

const I16_MAX = 32767;
const TILE_MAX = 255;   // a tile of a place fits a byte
const KIND = { met: BOOK_MET, fed: BOOK_FED, prints: BOOK_PRINTS };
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

// The time a prints row says (book_when: the part she was there + 1, six more for yesterday's), read back from its sentence "Prints in the
// grass. <name> was here <when>."; 0 when the sentence is none of the game's.
function prints_when(text) {
  if (typeof text !== 'string') return 0;
  for (let part = 0; part < WORD_PRINTS_WHEN.length; part++) {
    if (text.endsWith(WORD_PRINTS_WAS_HERE + WORD_PRINTS_WHEN[part] + WORD_LOG_PRINTS[1])) return part + 1;
    if (text.endsWith(WORD_PRINTS_WAS_HERE + WORD_PRINTS_WHEN_YDAY[part] + WORD_LOG_PRINTS[1])) return part + 1 + WORD_PRINTS_WHEN.length;
  }
  return 0;
}

// A row of the Log as { kind, who, w, when } when the Log has words for it (a kind it says, a place and part of day it knows, her id, and
// for her prints a time it knows), else null.
function book_row(sc, r) {
  const w = KIND[r.kind] === undefined ? null : when_where(sc, r);
  const who = id_of(r.id);
  const when = r.kind === 'prints' ? prints_when(r.text) : 0;
  return w === null || who < 0 || (r.kind === 'prints' && when === 0) ? null : { kind: KIND[r.kind], who, w, when };
}

// The rows of the Log the game has words for, oldest first. Her own met row, when she has none, is the Log's, whichever rows are kept.
function book_rows(sc, rec, book) {
  const rows = [];
  for (const r of book) {
    if (!is_object(r)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const row = book_row(sc, r);
    if (row === null) { scan_add(sc, 'book[] (a row the Log has no words for)', 1); continue; }
    if (row.kind === BOOK_MET && rec.her_day[row.who] === 0) her_put(rec, row.who, row.w);
    rows.push(row);
  }
  return rows;
}

// The Log keeps BOOK_MAX rows and drops the oldest when it is full (state/book.mjs book_add): a save that held more keeps the newest.
function conv_book(sc, rec, book) {
  if (book === undefined) return;
  if (!Array.isArray(book)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  const rows = book_rows(sc, rec, book);
  const first = Math.max(0, rows.length - BOOK_MAX);
  if (first > 0) scan_add(sc, 'book[] (older than the Log keeps)', first);
  for (let k = first; k < rows.length; k++) {
    const row = rows[k];
    const i = rec.book_n;
    rec.book_kind[i] = row.kind;
    rec.book_day[i] = row.w.day;
    rec.book_turn[i] = row.w.turn;
    rec.book_part[i] = row.w.part;
    rec.book_land[i] = row.w.land;
    rec.book_from[i] = row.w.from;
    rec.book_who[i] = row.who;
    rec.book_when[i] = row.when;
    rec.book_n += 1;
  }
  scan_elems(sc, 'book[]', book, ['d', 'part', 'place', 'from', 'id', 'kind', 't']);
}

// The kind of a haunt as the reference's page names it (`pages[id][part].k`, the site kinds of its haunts), by its HINT_ code.
const KEEP_KIND = { reed: HINT_REED, shore: HINT_SHORE, sweep: HINT_SWEEP, grove: HINT_GROVE, outcrop: HINT_OUTCROP };

// `pages[id][part]`: the haunt she was read keeping at that part of day, its tile and kind (her bed when `bed` is 1). A kind with no word
// on her page is dropped and counted.
function conv_keeps(sc, rec, id, pg) {
  for (let part = 0; part < WORD_PARTS.length; part++) {
    const q = pg[WORD_PARTS[part]];
    if (q === undefined) continue;
    if (!is_object(q)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const kind = q.bed === 1 ? HINT_BED : KEEP_KIND[q.k];
    if (kind === undefined) { scan_add(sc, 'pages{}.' + WORD_PARTS[part] + ' (a haunt kind with no word)', 1); continue; }
    const at = id * WORD_PARTS.length + part;
    rec.her_keep_x[at] = scan_int(sc, q.x, 0, TILE_MAX, 0);
    rec.her_keep_y[at] = scan_int(sc, q.y, 0, TILE_MAX, 0);
    rec.her_keep_k[at] = kind;
    scan_keys(sc, 'pages{}.' + WORD_PARTS[part], q, ['x', 'y', 'k', 'bed']);
  }
}

// `pages[id].met` and the haunts she was read keeping, of each Loika; the rest of a page (her bed) is dropped and counted.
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
    conv_keeps(sc, rec, id, pg);
    scan_elems(sc, 'pages{}', [pg], ['met'].concat(WORD_PARTS));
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
