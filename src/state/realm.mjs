// The queries the rules ask of the realm record (store/realm.mjs realm_load fills it from the seed's realm.bin).
// Pure; the rules never change the realm.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';

// The cell one step from `cell` toward dir, or -1 past the realm's edge. The reference's stepCell.
export function realm_neighbour(realm, cell, dir) {
  const x = (cell % MAP_W) + DIR_DX[dir];
  const y = ((cell / MAP_W) | 0) + DIR_DY[dir];
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  return y * MAP_W + x;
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

// The place of a first start's list a cell is, or -1.
export function realm_start_index(realm, cell) {
  for (let i = 0; i < realm.start_n; i++) if (realm.start_cell[i] === cell) return i;
  return -1;
}
