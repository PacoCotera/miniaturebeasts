// Read-only query on the Log for the screens (a screen never calls a rule): where a cell lies from the flag. rules/book.mjs re-exports it.
import { MAP_W } from '../data/expedition.mjs';
import { FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';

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
