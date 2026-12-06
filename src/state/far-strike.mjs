// The strike marks the storm drew for places the game does not hold (the lists are in the far-place record, state/far.mjs): each is kept as
// its cell, its world turn and the stream's draw, and lands in the place when it is first held (rules/far-hold.mjs, rules/strike.mjs).
import { FAR_STRIKE_MAX } from '../data/far.mjs';

// The storm's draw of the world turn `born` for the strike mark of the place `cell`, which is not held. Returns 1, or 0 when the record
// holds as many as it can (the mark is lost; the draw was made all the same, so the stream is the reference's).
export function far_strike_add(far, cell, born, draw) {
  if (far.strike_n >= FAR_STRIKE_MAX) return 0;
  far.strike_cell[far.strike_n] = cell;
  far.strike_born[far.strike_n] = born;
  far.strike_draw[far.strike_n] = draw;
  far.strike_n += 1;
  return 1;
}

// The oldest draw kept for `cell` leaves the record into `out` ({ born, draw }); the others keep their order. Returns 0 when none is kept.
export function far_strike_take(far, cell, out) {
  let at = 0;
  while (at < far.strike_n && far.strike_cell[at] !== cell) at += 1;
  if (at === far.strike_n) return 0;
  out.born = far.strike_born[at];
  out.draw = far.strike_draw[at];
  far.strike_n -= 1;
  for (; at < far.strike_n; at++) {
    far.strike_cell[at] = far.strike_cell[at + 1];
    far.strike_born[at] = far.strike_born[at + 1];
    far.strike_draw[at] = far.strike_draw[at + 1];
  }
  return 1;
}
