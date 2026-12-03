// The Log's rows inside the one game record (state/game.mjs holds it as g.book): plain numbers in fixed arrays, one row a thing that
// happened on a walk.
// A note names the setter rules call; the save's load (state/restore-pages.mjs) assigns too. Nothing else outside state/ assigns to them.
// Readers: ui/log.mjs (every field), ui/case-tabs.mjs (n, part), state/restore-pages.mjs (write_pages, every field).
// A row says the day (the expedition's number), the world turn, the part of day, the land of the place it happened in, where from the
// flag, the kind and the wild one it is about (her realm id, -1 for none).
import { MAP_W } from '../data/expedition.mjs';
import { BOOK_MAX, BOOK_DAYS, FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';

export function book_new() {
  return {
    n: 0,                                    // writer: book_add
    kind: new Uint8Array(BOOK_MAX),          // writer: book_add. BOOK_*
    day: new Int16Array(BOOK_MAX),           // writer: book_add. The expedition's number
    turn: new Int16Array(BOOK_MAX),          // writer: book_add. The world turn (T1 on the first day)
    part: new Uint8Array(BOOK_MAX),          // writer: book_add. The part of day
    land: new Uint8Array(BOOK_MAX),          // writer: book_add. The place's land (its word is WORD_LAND_NAME[land]), as it was where the row was written
    from: new Uint8Array(BOOK_MAX),          // writer: book_add. FROM_*
    who: new Int16Array(BOOK_MAX),           // writer: book_add. The wild one's realm id, -1 for none
    when: new Uint8Array(BOOK_MAX),          // writer: book_add (0), book_when_put. A prints row's time: the part she was there + 1, +6 for yesterday's; 0 for any other row
  };
}

function book_drop(b, i) {
  for (let k = i; k < b.n - 1; k++) book_copy(b, k, k + 1);
  b.n -= 1;
}

function book_copy(b, to, from) {
  b.kind[to] = b.kind[from]; b.day[to] = b.day[from]; b.turn[to] = b.turn[from]; b.part[to] = b.part[from];
  b.land[to] = b.land[from]; b.from[to] = b.from[from]; b.who[to] = b.who[from]; b.when[to] = b.when[from];
}

// A row at the end. Rows more than BOOK_DAYS - 1 days older than `day` are dropped, and the oldest goes when the arrays are full.
export function book_add(b, kind, day, turn, part, land, from, who) {
  for (let i = b.n - 1; i >= 0; i--) if (b.day[i] < day - (BOOK_DAYS - 1)) book_drop(b, i);
  if (b.n >= BOOK_MAX) book_drop(b, 0);
  const n = b.n;
  b.kind[n] = kind; b.day[n] = day; b.turn[n] = turn; b.part[n] = part; b.land[n] = land; b.from[n] = from; b.who[n] = who; b.when[n] = 0;
  b.n += 1;
}

// The row just added is a prints row: it says when she was at the haunt (rules/book.mjs).
export function book_when_put(b, when) {
  b.when[b.n - 1] = when;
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
