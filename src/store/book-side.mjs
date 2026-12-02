// The Log's rows kept beside the save, in a store entry of their own, so the save's format stays as it is (a decision of step 11b: the save's next version takes the rows into itself; DECISIONS.md). The entry
// is as old as the game it belongs to: it names the game by the time it began, and a game that began another time reads none of it. Text in, text out; the page's storage is the caller's.
import { BOOK_MAX } from '../data/log.mjs';
import { book_add, book_clear } from '../state/book.mjs';

export const BOOKSIDE_VERSION = 1;

// The rows of `book` as text, for the game that began at `began`.
export function book_side_write(book, began) {
  const rows = [];
  for (let i = 0; i < book.n; i++) rows.push([book.kind[i], book.day[i], book.turn[i], book.part[i], book.cell[i], book.from[i], book.who[i]]);
  return JSON.stringify({ v: BOOKSIDE_VERSION, began, rows });
}

// Fills `book` from the text when it is a whole entry of the game that began at `began`. Returns 1 when it did, 0 when the book is left empty.
export function book_side_read(text, began, book) {
  book_clear(book);
  let rec = null;
  try { rec = JSON.parse(text); } catch (e) { return 0; }
  if (!rec || rec.v !== BOOKSIDE_VERSION || rec.began !== began || !Array.isArray(rec.rows) || rec.rows.length > BOOK_MAX) return 0;
  for (const r of rec.rows) {
    if (!Array.isArray(r) || r.length !== 7 || !r.every((v) => Number.isInteger(v))) { book_clear(book); return 0; }
    book_add(book, r[0], r[1], r[2], r[3], r[4], r[5], r[6]);
  }
  return 1;
}
