// Before format 17 the Log's rows and her met rows were kept in two keys of the page's storage beside the save, each as the text of one
// JSON entry (rows of whole numbers, the cell of the place) that named the game by the time it began. This reads those two texts once, into
// the record, as the places' lands (the record keeps the word of a place, not its cell), so a game saved before format 17 keeps its Log and
// her page; the caller then writes the record and removes the two keys. Text in, the record filled; the page's storage is the caller's.
import { BOOK_MAX } from '../../data/log.mjs';
import { ID_MAX } from '../../data/night.mjs';
import { MAP_CELLS } from '../../data/save-limits.mjs';
import { pages_new } from './record-pages.mjs';
import { bounds_codes } from './bounds.mjs';

const SIDE_VERSION = 1;

// The whole entry of the game that began at `began`, or null.
function entry_of(text, began, room, width) {
  let doc = null;
  try { doc = JSON.parse(text); } catch (error) { return null; }
  if (!doc || doc.v !== SIDE_VERSION || doc.began !== began || !Array.isArray(doc.rows) || doc.rows.length > room) return null;
  const ok = doc.rows.every((row) => Array.isArray(row) && row.length === width && row.every((value) => Number.isInteger(value)));
  return ok ? doc.rows : null;
}

// The Log's rows of the old entry [kind, day, turn, part, cell, from, who]. A row with a cell off the map ends the
// lift: the Log is left empty.
function lift_book(rec, realm, text) {
  const rows = entry_of(text, rec.began, BOOK_MAX, 7);
  if (rows === null || rows.some((row) => row[4] < 0 || row[4] >= MAP_CELLS)) return 0;
  rec.book_n = rows.length;
  rows.forEach((row, i) => {
    [rec.book_kind[i], rec.book_day[i], rec.book_turn[i], rec.book_part[i]] = row;
    [rec.book_from[i], rec.book_who[i]] = [row[5], row[6]];
    rec.book_land[i] = realm.land[row[4]];
  });
  return 1;
}

// Her met rows of the old entry [id, day, turn, part, cell, from].
function lift_her(rec, realm, text) {
  const rows = entry_of(text, rec.began, ID_MAX, 6);
  if (rows === null || rows.some((row) => row[0] < 0 || row[0] >= ID_MAX || row[4] < 0 || row[4] >= MAP_CELLS)) return 0;
  for (const row of rows) {
    rec.her_day[row[0]] = row[1];
    rec.her_turn[row[0]] = row[2];
    rec.her_part[row[0]] = row[3];
    rec.her_land[row[0]] = realm.land[row[4]];
    rec.her_from[row[0]] = row[5];
  }
  return 1;
}

// Fills the record's Log and her met rows from the two old texts (null for a key that was not there). Returns how many of the two were
// taken up: 0, 1 or 2. A row with a code the game has no word
// for is not one the game wrote: both are left empty.
export function side_lift(rec, realm, book_text, her_text) {
  const taken = (book_text === null ? 0 : lift_book(rec, realm, book_text)) + (her_text === null ? 0 : lift_her(rec, realm, her_text));
  if (bounds_codes(rec)) return taken;
  Object.assign(rec, pages_new());
  return 0;
}
