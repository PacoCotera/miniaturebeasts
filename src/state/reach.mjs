// The places an expedition reaches, whatever its start: `reach_spread` makes the list (the Probe's page reads it for its dots), `reach_of`
// gives a first start's own baked list or else the spread (the warm stones, the lead and the end count read that). Pure.
import { DOT_MAX } from '../data/probe.mjs';
import { REACH_MAX } from '../data/expedition.mjs';
import { realm_neighbour, realm_crossable, realm_cheb, realm_start_index } from './realm.mjs';

// The list the last reach_spread or reach_of made, in the order reached: one list for the whole game, read before the next call.
export const REACH_CELLS = new Int16Array(DOT_MAX);

// The places the walk reaches from `start` inside `range` (a square of the range's side at most): the start's own place, then each place a
// crossing reaches from one already in the list (a step to a neighbour that realm_crossable allows). Fills REACH_CELLS; returns how many.
export function reach_spread(realm, start, range) {
  const out = REACH_CELLS;
  let count = 1;
  out[0] = start;
  for (let at = 0; at < count; at++) {
    for (let dir = 0; dir < 4; dir++) {
      const to = realm_neighbour(out[at], dir);
      if (realm_crossable(realm, to) === 0 || realm_cheb(to, start) > range || reach_has(out, count, to) === 1) continue;
      out[count] = to;
      count += 1;
    }
  }
  return count;
}

function reach_has(list, count, cell) {
  for (let k = 0; k < count; k++) if (list[k] === cell) return 1;
  return 0;
}

// The reach from `start` with `range`, in REACH_CELLS: a first start's baked list (nothing about it moves), else the spread of any other.
export function reach_of(realm, start, range) {
  if (start < 0) return 0;   // no start, no reach
  const at = realm_start_index(realm, start);
  if (at < 0) return reach_spread(realm, start, range);
  const count = realm.reach_n[at];
  for (let k = 0; k < count; k++) REACH_CELLS[k] = realm.reach[at * REACH_MAX + k];
  return count;
}
