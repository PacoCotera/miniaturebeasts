// The queries the rules ask of the realm record (store/realm.mjs realm_load fills it from the seed's realm.bin).
// Pure; the rules never change the realm.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { FIRST_START } from '../data/first-start.mjs';

// The cell `dx` columns and `dy` rows from `cell`, or -1 off the map. The one place that says where the map ends.
export function realm_cell_by(cell, dx, dy) {
  const x = (cell % MAP_W) + dx;
  const y = ((cell / MAP_W) | 0) + dy;
  return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? -1 : y * MAP_W + x;
}

// The cell one step from `cell` toward `dir` (DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT: a place's sides north, south, west and east are
// numbered the same), or -1 past the realm's edge. The reference's stepCell.
export function realm_neighbour(cell, dir) {
  return realm_cell_by(cell, DIR_DX[dir], DIR_DY[dir]);
}

// Is `cell` on the realm's border ring (the reference's G.coast, a ring of wide water)? A cell off the map counts as the coast.
export function realm_on_coast(cell) {
  if (cell < 0) return 1;
  const x = cell % MAP_W;
  const y = (cell / MAP_W) | 0;
  return x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? 1 : 0;
}

// The larger of the two distances along the map's axes (the reference's cheb).
export function realm_cheb(first, second) {
  const dx = Math.abs((first % MAP_W) - (second % MAP_W));
  const dy = Math.abs(((first / MAP_W) | 0) - ((second / MAP_W) | 0));
  return dx > dy ? dx : dy;
}

// Is `cell` a place the map shows (rev: the game's revealed cells) that a walk can start in: passable and not on an island (the
// reference's placeValid once something is revealed)? A first start's own places are not asked here: they are on the list.
export function realm_revealed_start(realm, rev, cell) {
  return rev[cell] === 1 && realm.pass[cell] === 1 && realm.island[cell] === 0 ? 1 : 0;
}

// The cell a new game's start map stands on first: the offered start with the home kinds nearest (data/first-start.mjs, one index per
// seed of the set); the first of the list for a seed not in it.
export function realm_first_cell(realm) {
  const at = SET_SEEDS.indexOf(realm.seed);
  const i = at >= 0 ? FIRST_START[at] : 0;
  return realm.start_cell[i < realm.start_n ? i : 0];
}

// The place of a first start's list a cell is, or -1.
export function realm_start_index(realm, cell) {
  for (let i = 0; i < realm.start_n; i++) if (realm.start_cell[i] === cell) return i;
  return -1;
}
