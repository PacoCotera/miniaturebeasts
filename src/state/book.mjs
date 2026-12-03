// The Log's rows inside the one game record (state/game.mjs holds it as g.book): plain numbers in fixed arrays, one row a thing that
// happened on a walk.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them.
// A row says the day (the expedition's number), the world turn, the part of day, the realm cell it happened in, where from the flag, the kind and the wild one it is about (her realm id, -1 for none).
import { BOOK_MAX, BOOK_DAYS } from '../data/log.mjs';

export function book_new() {
  return {
    n: 0,                                    // writer: book_add, book_clear
    kind: new Uint8Array(BOOK_MAX),          // writer: book_add. BOOK_*
    day: new Int16Array(BOOK_MAX),           // writer: book_add. The expedition's number
    turn: new Int16Array(BOOK_MAX),          // writer: book_add. The world turn (T1 on the first day)
    part: new Uint8Array(BOOK_MAX),          // writer: book_add. The part of day
    cell: new Int16Array(BOOK_MAX),          // writer: book_add. The realm cell
    from: new Uint8Array(BOOK_MAX),          // writer: book_add. FROM_*
    who: new Int16Array(BOOK_MAX),           // writer: book_add. The wild one's realm id, -1 for none
  };
}

function book_drop(b, i) {
  for (let k = i; k < b.n - 1; k++) book_copy(b, k, k + 1);
  b.n -= 1;
}

function book_copy(b, to, from) {
  b.kind[to] = b.kind[from]; b.day[to] = b.day[from]; b.turn[to] = b.turn[from]; b.part[to] = b.part[from];
  b.cell[to] = b.cell[from]; b.from[to] = b.from[from]; b.who[to] = b.who[from];
}

// A row at the end. Rows more than BOOK_DAYS - 1 days older than `day` are dropped, and the oldest goes when the arrays are full.
export function book_add(b, kind, day, turn, part, cell, from, who) {
  for (let i = b.n - 1; i >= 0; i--) if (b.day[i] < day - (BOOK_DAYS - 1)) book_drop(b, i);
  if (b.n >= BOOK_MAX) book_drop(b, 0);
  const n = b.n;
  b.kind[n] = kind; b.day[n] = day; b.turn[n] = turn; b.part[n] = part; b.cell[n] = cell; b.from[n] = from; b.who[n] = who;
  b.n += 1;
}

// Empties the book (a new world).
export function book_clear(b) {
  b.n = 0;
}
