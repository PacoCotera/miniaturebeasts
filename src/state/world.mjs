// The places the game holds: each slot is one baked place (its level record, the word for its ground) and the realm cell it stands in.
// Made once at load by store/set.mjs; the rules read it and never change it.
import { PLACES_MAX } from '../data/expedition.mjs';

export function world_new(realm) {
  return { realm: realm, n: 0, cell: new Int16Array(PLACES_MAX).fill(-1), lv: new Array(PLACES_MAX).fill(null), land: new Array(PLACES_MAX).fill('') };
}

// Puts a baked place in the next slot; returns the slot, or -1 when the slots are full.
export function world_add(w, cell, lv, land) {
  if (w.n >= PLACES_MAX) return -1;
  const slot = w.n;
  w.cell[slot] = cell;
  w.lv[slot] = lv;
  w.land[slot] = land;
  w.n += 1;
  return slot;
}

// The slot of the place that stands in a realm cell, or -1 for a cell the game does not hold.
export function world_slot(w, cell) {
  for (let i = 0; i < w.n; i++) if (w.cell[i] === cell) return i;
  return -1;
}
