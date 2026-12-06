// The Log's rows, her met rows and her last sightings of an old save (format 17). The reference keeps a row of the Log with its sentence,
// the place's name and where it lies from the flag as words; the record
// keeps the codes of the words the game has (data/log.mjs, WORD_PARTS, WORD_LAND_NAME) and writes the sentence again; a prints row keeps
// the time its
// sentence says (book_when). A row of a kind the
// Log has no words for yet (a habit noted, crept near, a find)
// is dropped and counted; so is a row whose place or part is no word of the game's. Her page's haunts (`pages[id][part]`, where she keeps)
// are the record's her_keep_*.
// Her met rows are `pages[id].met`; the reference's page also reads the Log's own met row when the page has none (drawHer
// :6833), so that row fills hers.
import { SAVE_ERR_FIELD, MAP_CELLS, ROWS_MAX } from '../data/save-limits.mjs';
import { BOOK_MAX, BOOK_PRINTS, BOOK_MET, BOOK_FED } from '../data/log.mjs';
import { WORD_PRINTS_WAS_HERE, WORD_PRINTS_WHEN, WORD_PRINTS_WHEN_YDAY, WORD_LOG_PRINTS } from '../data/prints-words.mjs';
import { ID_MAX } from '../data/night.mjs';
import { LOOKS_PLAIN, LOOKS_SADDLE } from '../data/her.mjs';
import { WORD_PARTS, WORD_LAND_NAME } from '../data/words.mjs';
import { WORD_LOG_AT_FLAG, WORD_LOG_WAYS, WORD_LOG_FROM_FLAG } from '../data/log-words.mjs';
import { HINT_REED, HINT_SHORE, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_BED } from '../data/diet.mjs';
import { scan_int, scan_fail, scan_add, scan_keys, scan_elems } from './scan.mjs';

const I16_MAX = 32767;
const TILE_MAX = 255;   // a tile of a place fits a byte
const KIND = { met: BOOK_MET, fed: BOOK_FED, prints: BOOK_PRINTS };
const FROM_WORDS = [WORD_LOG_AT_FLAG].concat(WORD_LOG_WAYS.map((way) => way + WORD_LOG_FROM_FLAG));   // by FROM_FLAG, FROM_NORTH ..

function is_object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// The id of a creature as a key or a number, when the rewrite's table has room for it; else -1.
function id_of(value) {
  const number = typeof value === 'string' && /^[0-9]+$/.test(value) ? +value : value;
  return Number.isInteger(number) && number >= 0 && number < ID_MAX ? number : -1;
}

// The cell of a place as the reference keys it (a string of digits), when it is a cell of the map; else -1.
function cell_of(value) {
  const number = typeof value === 'string' && /^[0-9]+$/.test(value) ? +value : value;
  return Number.isInteger(number) && number >= 0 && number < MAP_CELLS ? number : -1;
}

// { day, turn, part, land, from } of a reference row (the Log's, or `pages[id].met`), or null when its part, place or flag
// is no word of the game's.
function when_where(sc, row) {
  const part = WORD_PARTS.indexOf(row.part);
  const land = WORD_LAND_NAME.indexOf(row.place);
  const from = FROM_WORDS.indexOf(row.from);
  if (part < 0 || land < 0 || from < 0) return null;
  return { day: scan_int(sc, row.d, 1, I16_MAX, 1), turn: scan_int(sc, row.t, 0, I16_MAX, 0), part, land, from };
}

function her_put(rec, id, where) {
  rec.her_day[id] = where.day;
  rec.her_turn[id] = where.turn;
  rec.her_part[id] = where.part;
  rec.her_land[id] = where.land;
  rec.her_from[id] = where.from;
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
function book_row(sc, row) {
  const where = KIND[row.kind] === undefined ? null : when_where(sc, row);
  const who = id_of(row.id);
  const when = row.kind === 'prints' ? prints_when(row.text) : 0;
  return where === null || who < 0 || (row.kind === 'prints' && when === 0) ? null : { kind: KIND[row.kind], who, w: where, when };
}

// The rows of the Log the game has words for, oldest first. Her own met row, when she has none, is the Log's, whichever rows are kept.
function book_rows(sc, rec, book) {
  const rows = [];
  for (const entry of book) {
    if (!is_object(entry)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const row = book_row(sc, entry);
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
    const words = pg[WORD_PARTS[part]];
    if (words === undefined) continue;
    if (!is_object(words)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const kind = words.bed === 1 ? HINT_BED : KEEP_KIND[words.k];
    if (kind === undefined) { scan_add(sc, 'pages{}.' + WORD_PARTS[part] + ' (a haunt kind with no word)', 1); continue; }
    const at = id * WORD_PARTS.length + part;
    rec.her_keep_x[at] = scan_int(sc, words.x, 0, TILE_MAX, 0);
    rec.her_keep_y[at] = scan_int(sc, words.y, 0, TILE_MAX, 0);
    rec.her_keep_k[at] = kind;
    scan_keys(sc, 'pages{}.' + WORD_PARTS[part], words, ['x', 'y', 'k', 'bed']);
  }
}

// `pages[id].met`, the haunts she was read keeping and whether her bed was seen, of each Loika; the tile of that bed is dropped and counted.
function conv_her(sc, rec, pages) {
  if (pages === undefined) return;
  if (!is_object(pages)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const key of Object.keys(pages)) {
    const id = id_of(key);
    if (id < 0) { scan_add(sc, 'pages{} (an id past the rewrite\'s table)', 1); continue; }
    const pg = pages[key];
    if (!is_object(pg)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    if (is_object(pg.met)) {
      const where = when_where(sc, pg.met);
      if (where === null) scan_add(sc, 'pages{}.met (a part or place the game has no word for)', 1); else her_put(rec, id, where);
    }
    conv_keeps(sc, rec, id, pg);
    if (is_object(pg.bed)) rec.bed_seen[id] = 1;   // her bed seen: its tile is read by nothing, and counted as dropped below
    scan_elems(sc, 'pages{}', [pg], ['met'].concat(WORD_PARTS));
  }
}

// `seenAt[id]`: the cell (a key string in the reference), the tile she stood on (x, y) and the world turn. Her kind is dropped and counted.
function conv_seen(sc, rec, seen) {
  if (seen === undefined) return;
  if (!is_object(seen)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const key of Object.keys(seen)) {
    const id = id_of(key);
    const seen_row = seen[key];
    if (!is_object(seen_row)) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const cell = cell_of(seen_row.k);
    if (id < 0 || cell < 0) { scan_add(sc, 'seenAt{} (an id or a place the rewrite has no room for)', 1); continue; }
    rec.seen_cell[id] = cell;
    rec.seen_turn[id] = scan_int(sc, seen_row.t, 0, I16_MAX, 0);
    rec.seen_tile[id] = scan_int(sc, seen_row.y, 0, ROWS_MAX - 1, 0) * 256 + scan_int(sc, seen_row.x, 0, 255, 0);
    rec.last_tile[id] = rec.seen_tile[id];
    scan_elems(sc, 'seenAt{}', [seen_row], ['k', 't', 'x', 'y']);
  }
}

// `follow`: the id (a string in the reference) of the Loika the goal follows. One past the rewrite's table is dropped and counted.
function conv_follow(sc, rec, follow) {
  if (follow === undefined) return;
  const id = id_of(follow);
  if (id < 0) { scan_add(sc, 'follow (an id past the rewrite\'s table)', 1); return; }
  rec.her_follow[0] = id;
}

// `looks[id]`: 1 where the reference's page found she shows the saddle, 0 where not; an id it never asked stays unknown.
function conv_looks(sc, rec, looks) {
  if (looks === undefined) return;
  if (!is_object(looks)) { scan_fail(sc, SAVE_ERR_FIELD); return; }
  for (const key of Object.keys(looks)) {
    const id = id_of(key);
    if (id < 0) { scan_add(sc, 'looks{} (an id past the rewrite\'s table)', 1); continue; }
    const shown = scan_int(sc, looks[key], 0, 1, 0);
    rec.looks[id] = shown === 1 ? LOOKS_SADDLE : LOOKS_PLAIN;
  }
}

// Fills the Log's rows, her met rows, her last sightings, the Loika the goal follows and her looks of the record from the old save `save`,
// the one that chain_run reads and every other part of the converter takes.
export function conv_pages(sc, rec, save) {
  conv_follow(sc, rec, save.follow);
  conv_looks(sc, rec, save.looks);
  conv_her(sc, rec, save.pages);
  conv_book(sc, rec, save.book);
  conv_seen(sc, rec, save.seenAt);
  conv_keep_cells(rec);
}

// The reference's page keeps no place for her haunts; they lie where she lives, which is where she was last seen. A Loika with a haunt on
// her page and no sighting keeps none on the map.
function conv_keep_cells(rec) {
  for (let id = 0; id < ID_MAX; id++) {
    let kept = 0;
    for (let part = 0; part < WORD_PARTS.length; part++) kept |= rec.her_keep_k[id * WORD_PARTS.length + part];
    if (kept !== 0) rec.keep_cell[id] = rec.seen_cell[id];
  }
}
