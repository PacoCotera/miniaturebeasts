// The places the game holds: each is one baked place (its level record, the word for its ground), found by the realm cell it stands in. A
// place's slot IS its cell, so the level, the baked place, the camera and every per-place fact of the game record (g.place[cell]) and of
// the save are read by the same number. `cell[0..n)` lists the cells held, in the order they were added. Made once at load by
// store/set.mjs; the rules read it and never change it. `map` is the seed's map file record (store/mapfile.mjs), the landmarks' source.
import { MAP_CELLS, PLACES_MAX } from '../data/expedition.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { stones_new } from './stones.mjs';
import { realm_land_at } from './realm.mjs';

// `slot` is the land's slot in the realm's atlas (the Meadows' unless said). `beside[side]` is the world of the land in
// hand beyond that side (N, S, W, E), or null: put there by main when the land's files are in (the rules read only this;
// they import nothing of main or src/land).
export function world_new(realm, slot = LAND_MEADOWS) {
  const cell = new Int16Array(PLACES_MAX).fill(-1);
  // stones: every place's stones, the far ones too (state/stones.mjs)
  const lv = new Array(MAP_CELLS).fill(null);
  return { realm, slot, beside: [null, null, null, null], count: 0, cell, lv, stones: stones_new(), map: null };
}

// Puts a baked place in the slot of its cell; returns the slot, or -1 when the places are full, the cell is not on
// the map or is held already.
export function world_add(world, cell, lv) {
  if (world.count >= PLACES_MAX || cell < 0 || cell >= MAP_CELLS || world.lv[cell] !== null) return -1;
  world.cell[world.count] = cell;
  world.lv[cell] = lv;
  world.count += 1;
  return cell;
}

// The slot of the place that stands in a realm cell (the cell itself), or -1 for a cell the game does not hold.
export function world_slot(world, cell) {
  return cell >= 0 && cell < MAP_CELLS && world.lv[cell] !== null ? cell : -1;
}

// What lies beyond a side of this land (data/map.mjs LAND_NONE, LAND_UNBAKED or LAND_BAKED + the slot): the realm's table for the
// Meadows, else by the atlas (only the Meadows lie baked beside another land).
export function world_land_beside(world, side) {
  return realm_land_at(world.realm, world.slot, side);
}
