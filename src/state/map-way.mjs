// The way to a place over the land he has seen, for the map's target (docs/map.md): a read-only query like state/map-known.mjs,
// which it asks what a place is. The places are those of the realm's grid, crossed one side at a time; nothing is spent and nothing is
// written but the caller's own list. Whole numbers only.
import { MAP_W, MAP_H, MAP_CELLS } from '../data/expedition.mjs';
import { known_place_seen } from './map-known.mjs';

const STEP_DX = [0, 0, -1, 1];   // the four places next door: north, south, west, east
const STEP_DY = [-1, 1, 0, 0];
const back = new Int16Array(MAP_CELLS);    // the place each place was first reached from; -1 where it was not reached
const queue = new Int16Array(MAP_CELLS);

// The place beyond side `side` (0 to 3: north, south, west, east) of the place at `cell`, -1 where the land ends.
export function map_beyond(cell, side) {
  const x = (cell % MAP_W) + STEP_DX[side];
  const y = ((cell / MAP_W) | 0) + STEP_DY[side];
  return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : y * MAP_W + x;
}

// Breadth first from the place `from` until `to` is reached, over the places he has seen and `to` itself (a target may not be seen yet).
// Fills `back`; returns whether `to` was reached.
function search(game, from, to) {
  back.fill(-1);
  back[from] = from;
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  while (head < tail && back[to] < 0) {
    const cell = queue[head++];
    for (let side = 0; side < STEP_DX.length; side++) {
      const next = map_beyond(cell, side);
      if (next < 0 || back[next] >= 0) continue;
      if (next !== to && known_place_seen(game, next) === 0) continue;
      back[next] = cell;
      queue[tail++] = next;
    }
  }
  return back[to] >= 0;
}

// The fewest crossings from the place `from` to the place `to`, or -1 where no way over the land he has seen is known.
export function map_way_crossings(game, from, to) {
  if (search(game, from, to) === false) return -1;
  let crossings = 0;
  for (let cell = to; cell !== from; cell = back[cell]) crossings++;
  return crossings;
}

// Fills `way` (an Int16Array of MAP_CELLS) with the places of that way from `from` to `to`, both included, and returns how many places
// that is, or 0 where no way is known.
export function map_way_places(game, from, to, way) {
  const crossings = map_way_crossings(game, from, to);
  if (crossings < 0) return 0;
  let at = crossings + 1;
  for (let cell = to; at > 0; cell = back[cell]) way[--at] = cell;
  return crossings + 1;
}
