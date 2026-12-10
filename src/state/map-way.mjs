// The way to a place over the land he has seen, for the map's target (docs/map.md): a read-only query like state/map-known.mjs,
// which it asks what a place is. The places are those of the realm's grid, crossed one side at a time, and only where the reach view's
// own step would cross: a place within the Probe's reach, held by the game, over a side that opens (state/edge.mjs); where no such way
// is known the answer is none. Nothing is spent and nothing is written but the caller's own list. Whole numbers only.
import { MAP_CELLS, PHASE_MAP } from '../data/expedition.mjs';
import { DIR_COUNT } from '../data/walk.mjs';
import { known_place_seen } from './map-known.mjs';
import { edge_side_open } from './edge.mjs';
import { realm_cheb, realm_neighbour } from './realm.mjs';
import { target_place } from './map-target.mjs';

export const SHUT_MAX = 4;                 // the most crossings a list of shut ones holds
export const SHUT_NONE = 65535;
const back = new Int16Array(MAP_CELLS);    // the place each place was first reached from; -1 where it was not reached
const queue = new Int16Array(MAP_CELLS);

// A list of crossings the way is not to use: SHUT_MAX pairs of places, a pair of SHUT_NONE where it is free.
export function shut_new() {
  return new Uint16Array(2 * SHUT_MAX).fill(SHUT_NONE);
}

// Shuts the crossing between the places `one` and `other` in `shut`, either way over. Returns 0 where the list is full.
export function shut_add(shut, one, other) {
  for (let k = 0; k < SHUT_MAX; k++) {
    if (shut[2 * k] !== SHUT_NONE) continue;
    shut[2 * k] = one;
    shut[2 * k + 1] = other;
    return 1;
  }
  return 0;
}

function is_shut(shut, here, there) {
  for (let k = 0; shut !== null && k < SHUT_MAX; k++) {
    const first = shut[2 * k];
    const second = shut[2 * k + 1];
    if ((first === here && second === there) || (first === there && second === here)) return true;
  }
  return false;
}

// Can he cross from the place at `cell` to the one beyond its side `side` (`next`, on the land) as the reach view's step does: the place
// within the Probe's reach, held by the game, and the side between the two places open (a cliff or water along it is not a way)? The
// sides are numbered as the walk's directions are (DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT).
function crossing_open(game, cell, side, next) {
  const world = game.world;
  if (world === null || realm_cheb(next, game.start_cell) > game.range) return false;
  const here = world.lv[cell];
  const there = world.lv[next];
  return here !== null && there !== null && edge_side_open(here, there, side) === 1;
}

// May the search enter the place `next` on its way to `to`?
function may_cross_into(game, next, to, walked) {
  if (walked === 1) return game.been[next] === 1;
  return next === to || known_place_seen(game, next) === 1;
}

// Breadth first from the place `from` until `to` is reached, by the crossings he can make: over the places he has seen and `to` itself (a
// target may not be seen yet), or with `walked` 1 over the places he has been in, `to` among them. Fills `back`.
// The crossings in `shut` (a record, or null for none) are not made. Returns whether `to` was reached from `from` by those crossings.
function search(game, from, to, walked, shut) {
  back.fill(-1);
  back[from] = from;
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  while (head < tail && back[to] < 0) {
    const cell = queue[head++];
    for (let side = 0; side < DIR_COUNT; side++) {
      const next = realm_neighbour(cell, side);
      if (next < 0 || back[next] >= 0) continue;
      if (!may_cross_into(game, next, to, walked)) continue;
      if (is_shut(shut, cell, next) || !crossing_open(game, cell, side, next)) continue;
      back[next] = cell;
      queue[tail++] = next;
    }
  }
  return back[to] >= 0;
}

// The fewest crossings from the place `from` to the place `to`, or -1 where no way over the land he has seen is known.
export function map_way_crossings(game, from, to) {
  return reached_crossings(game, from, to, 0, null);
}

// The same over the places he has been in only (Go there's way: the map never takes him somewhere he has not been), or -1 where `to` is
// not joined to `from` by them.
export function map_walked_crossings(game, from, to) {
  return reached_crossings(game, from, to, 1, null);
}

function reached_crossings(game, from, to, walked, shut) {
  if (search(game, from, to, walked, shut) === false) return -1;
  let crossings = 0;
  for (let cell = to; cell !== from; cell = back[cell]) crossings++;
  return crossings;
}

// Fills `way` (an Int16Array of MAP_CELLS) with the places of that way from `from` to `to`, both included, and returns how many places
// that is, or 0 where no way is known, not using the crossings in `shut` (a record of shut_new, or null).
export function map_way_places(game, from, to, way, shut) {
  const crossings = reached_crossings(game, from, to, 0, shut);
  if (crossings < 0) return 0;
  let at = crossings + 1;
  for (let cell = to; at > 0; cell = back[cell]) way[--at] = cell;
  return crossings + 1;
}

// The place after `from` on the way to `to`, or -1 where `to` is `from` or no way is known: where the first crossing of the way leads.
export function map_way_next(game, from, to) {
  return first_of(game, from, to, 0);
}

// The same over the places he has been in only.
export function map_walked_next(game, from, to) {
  return first_of(game, from, to, 1);
}

function first_of(game, from, to, walked) {
  if (reached_crossings(game, from, to, walked, null) < 1) return -1;
  let cell = to;
  while (back[cell] !== from) cell = back[cell];
  return cell;
}

// How many crossings Go there (rules/go-there.mjs) would make from the place he stands in, 0 where it is not offered: not on the reach
// view, no target, or no way to it over places he has been in.
export function map_go_there_crossings(game) {
  const target = target_place(game);
  if (game.phase !== PHASE_MAP || target < 0) return 0;
  return Math.max(0, map_walked_crossings(game, game.cell, target));
}
