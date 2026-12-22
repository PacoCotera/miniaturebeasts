// The Log's rows inside the one game record (state/game.mjs holds it as g.book): plain numbers in fixed arrays, one row a thing that
// happened on a walk.
// A note names the setter rules call; the save's load (state/restore-pages.mjs) assigns too. Nothing else outside state/ assigns to them.
// Readers: ui/log.mjs (every field), ui/case-tabs.mjs (n, part), state/restore-pages.mjs (write_pages, every field).
// A row says the day (the expedition's number), the world turn, the part of day, the land of the place it happened in, where from the
// flag, the kind and the wild one it is about (her realm id, -1 for none).
import { MAP_W } from '../data/expedition.mjs';
import { LAND_MEADOWS } from '../data/save-limits.mjs';
import { BOOK_MAX, BOOK_DAYS, FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';

export function book_new() {
  return {
    count: 0,                                    // writer: book_add
    kind: new Uint8Array(BOOK_MAX),          // writer: book_add. BOOK_*
    day: new Int16Array(BOOK_MAX),           // writer: book_add. The expedition's number
    turn: new Int16Array(BOOK_MAX),          // writer: book_add. The world turn (T1 on the first day)
    part: new Uint8Array(BOOK_MAX),          // writer: book_add. The part of day
    // writer: book_add. The place's land (its word is WORD_LAND_NAME[land]), as it was where the row was written
    land: new Uint8Array(BOOK_MAX),
    // writer: book_add. The land the row was written in (its slot in the atlas), and her name's number (the kind in the high byte) then: a
    // row of another land cannot read her name from the tables of the land in play.
    atlas: new Uint8Array(BOOK_MAX).fill(LAND_MEADOWS),
    name: new Uint16Array(BOOK_MAX),
    from: new Uint8Array(BOOK_MAX),          // writer: book_add. FROM_*
    who: new Int16Array(BOOK_MAX),           // writer: book_add. The wild one's realm id, -1 for none
    // writer: book_add (0), book_when_put. A prints row's time: the part she was there + 1, +6 for yesterday's; 0 for any other row
    when: new Uint8Array(BOOK_MAX),
  };
}

function book_drop(book, i) {
  for (let k = i; k < book.count - 1; k++) book_copy(book, k, k + 1);
  book.count -= 1;
}

function book_copy(book, to, from) {
  book.kind[to] = book.kind[from]; book.day[to] = book.day[from]; book.turn[to] = book.turn[from]; book.part[to] = book.part[from];
  book.land[to] = book.land[from]; book.atlas[to] = book.atlas[from]; book.name[to] = book.name[from]; book.from[to] = book.from[from]; book.who[to] = book.who[from]; book.when[to] = book.when[from];
}

// A row at the end: `entry` is { kind, day, turn, part, land, atlas, name, from, who }, the fields of the arrays above. Rows more than BOOK_DAYS - 1
// days older than its day are dropped, and the oldest goes when the arrays are full.
export function book_add(book, entry) {
  for (let i = book.count - 1; i >= 0; i--) if (book.day[i] < entry.day - (BOOK_DAYS - 1)) book_drop(book, i);
  if (book.count >= BOOK_MAX) book_drop(book, 0);
  const row = book.count;
  book.kind[row] = entry.kind;
  book.day[row] = entry.day;
  book.turn[row] = entry.turn;
  book.part[row] = entry.part;
  book.land[row] = entry.land;
  book.atlas[row] = entry.atlas;
  book.name[row] = entry.name;
  book.from[row] = entry.from;
  book.who[row] = entry.who;
  book.when[row] = 0;
  book.count += 1;
}

// The row just added is a prints row: it says when she was at the haunt (rules/book.mjs).
export function book_when_put(book, when) {
  book.when[book.count - 1] = when;
}


// Where the cell lies from the flag: at it, else the way of the longer of the two distances (east or west on a tie).
export function book_from(start, cell) {
  const dx = (cell % MAP_W) - (start % MAP_W);
  const dy = Math.floor(cell / MAP_W) - Math.floor(start / MAP_W);
  if (dx === 0 && dy === 0) return FROM_FLAG;
  const ax = dx < 0 ? -dx : dx;
  const ay = dy < 0 ? -dy : dy;
  if (ax >= ay) return dx > 0 ? FROM_EAST : FROM_WEST;
  return dy > 0 ? FROM_SOUTH : FROM_NORTH;
}
