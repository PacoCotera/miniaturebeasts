// The places the game holds: each is one baked place (its level record, the word for its ground), found by the realm cell it stands in. A
// place's slot IS its cell, so the level, the baked place, the camera and every per-place fact of the game record (g.place[cell]) and of
// the save are read by the same number. `cell[0..n)` lists the cells held, in the order they were added. Made once at load by
// store/set.mjs; the rules read it and never change it.
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';
import { stones_new } from './stones.mjs';

export function world_new(realm) {
  const cell = new Int16Array(PLACES_MAX).fill(-1);
  // stones: every place's stones, the far ones too (state/stones.mjs)
  return { realm: realm, n: 0, cell: cell, lv: new Array(MAP_CELLS).fill(null), land: new Array(MAP_CELLS).fill(''), stones: stones_new() };
}

// Puts a baked place in the slot of its cell; returns the slot, or -1 when the places are full, the cell is not on the map or
// is held already.
export function world_add(w, cell, lv, land) {
  if (w.n >= PLACES_MAX || cell < 0 || cell >= MAP_CELLS || w.lv[cell] !== null) return -1;
  w.cell[w.n] = cell;
  w.lv[cell] = lv;
  w.land[cell] = land;
  w.n += 1;
  return cell;
}

// The slot of the place that stands in a realm cell (the cell itself), or -1 for a cell the game does not hold.
export function world_slot(w, cell) {
  return cell >= 0 && cell < MAP_CELLS && w.lv[cell] !== null ? cell : -1;
}
