// What the walk writes in the Log (the reference's bookEv): a row at the moment a thing happens, with the day, the world turn, the part of day, the place and where it lies from the flag (bookFrom). The rewrite
// has one thing to write so far, a Loika met and named ("Met her. She is Mallow now."). Writes only through state/.
import { MAP_W } from '../data/expedition.mjs';
import { BOOK_MET, FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';
import { book_add } from '../state/book.mjs';
import { day_part } from './day.mjs';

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

// A Loika is met and named, here, now.
export function book_met(g, id) {
  book_add(g.book, BOOK_MET, g.exp_n, g.days + 1, day_part(g.spent), g.cell, book_from(g.start_cell, g.cell), id);
}
