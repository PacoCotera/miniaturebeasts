// The queries the rules ask of the realm record (store/realm.mjs realm_load fills it from the seed's realm.bin).
// Pure; the rules never change the realm.
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY, DIR_UP, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { FIRST_START } from '../data/first-start.mjs';
import { LAND_BESIDE, LAND_BESIDE_KIND } from '../data/land-beside.mjs';
import { LAND_NONE, LAND_UNBAKED, LAND_BAKED, ATLAS_W, LANDK_MEADOWS, LANDK_HILLS, LANDK_TALLWOOD } from '../data/map.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { LAND_OPEN, LAND_WOOD, LAND_HEATH } from '../data/turn.mjs';
import { FIT_N, FIT_S, FIT_W, FIT_E } from '../data/fit.mjs';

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

// The cell of the land beyond a side of the map's edge a step from `cell` toward `dir` comes to: the same row (or column) on the far
// land's facing edge. `cell` must stand on that edge (realm_neighbour is -1).
export function realm_cell_across(cell, dir) {
  const x = cell % MAP_W;
  const y = (cell / MAP_W) | 0;
  if (dir === DIR_LEFT) return y * MAP_W + MAP_W - 1;
  if (dir === DIR_RIGHT) return y * MAP_W;
  return dir === DIR_UP ? (MAP_H - 1) * MAP_W + x : x;
}

// The larger of the two distances along the map's axes (the reference's cheb).
export function realm_cheb(first, second) {
  const dx = Math.abs((first % MAP_W) - (second % MAP_W));
  const dy = Math.abs(((first / MAP_W) | 0) - ((second / MAP_W) | 0));
  return dx > dy ? dx : dy;
}

// Is the cell within the Probe's range of the cell he set out from (game.start_cell, game.range)?
export function realm_in_range(game, cell) {
  return realm_cheb(cell, game.start_cell) <= game.range ? 1 : 0;
}

// Is `cell` a place the map shows (rev: the game's revealed cells) that a walk can start in: passable and not on an island (the
// reference's placeValid once something is revealed)? A first start's own places are not asked here: they are on the list.
export function realm_revealed_start(realm, rev, cell) {
  return rev[cell] === 1 && realm.pass[cell] === 1 && realm.island[cell] === 0 ? 1 : 0;
}

// The cell a new game's start map stands on first: the offered start with the home kinds nearest (data/first-start.mjs, one index per
// seed of the set); the first of the list for a seed not in it. A land other than the Meadows (`slot`, its place in the atlas) offers its
// own list and stands on its first start.
export function realm_first_cell(realm, slot = LAND_MEADOWS) {
  if (slot !== LAND_MEADOWS) return realm.start_cell[0];
  const at = SET_SEEDS.indexOf(realm.seed);
  const i = at >= 0 ? FIRST_START[at] : 0;
  return realm.start_cell[i < realm.start_n ? i : 0];
}

// What lies beyond a side of the Meadows (data/land-beside.mjs, one row of four for each seed of the set): LAND_NONE, LAND_UNBAKED or
// LAND_BAKED + the slot. A seed not in the set has no land beside it.
export function realm_land_beside(realm, side) {
  const at = SET_SEEDS.indexOf(realm.seed);
  return at >= 0 ? LAND_BESIDE[at * 4 + side] : LAND_NONE;
}

// The same for the land at atlas slot `slot` of this realm: the table for the Meadows; for another land the slot beside it
// on that side: none off the atlas, the Meadows (always baked) when that is the slot, else a land not baked yet (only the
// lands beside the Meadows are baked, tools/bake-land-beside.mjs).
export function realm_land_at(realm, slot, side) {
  if (slot === LAND_MEADOWS) return realm_land_beside(realm, side);
  const across = (slot % ATLAS_W) + DIR_DX[side];
  const down = ((slot / ATLAS_W) | 0) + DIR_DY[side];
  if (across < 0 || down < 0 || across >= ATLAS_W || down >= ATLAS_W) return LAND_NONE;
  const next = across + ATLAS_W * down;
  return next === LAND_MEADOWS ? LAND_BAKED + next : LAND_UNBAKED;
}

// The kind of the land at atlas slot `slot` (data/map.mjs LANDK_): the Meadows, else the baked land beside them that holds the slot
// (data/land-beside.mjs LAND_BESIDE_KIND). Only the lands beside the Meadows are baked, so no other land is asked.
export function realm_land_kind(realm, slot) {
  const at = SET_SEEDS.indexOf(realm.seed);
  if (slot === LAND_MEADOWS || at < 0) return LANDK_MEADOWS;
  for (let side = 0; side < 4; side++) if (LAND_BESIDE[at * 4 + side] === LAND_BAKED + slot) return LAND_BESIDE_KIND[at * 4 + side];
  return LANDK_MEADOWS;
}

// Is the land in play (a world) the Hills? Their open ground is the heath: the words call it so (data/words.mjs WORD_LAND_HEATH).
export function realm_in_hills(world) {
  return world !== null && realm_land_kind(world.realm, world.slot) === LANDK_HILLS ? 1 : 0;
}

// The land code whose word names the open ground of a land of this kind: the Hills' heath, the Tallwood's wood, else the meadow.
export function realm_open_land(kind) {
  if (kind === LANDK_HILLS) return LAND_HEATH;
  return kind === LANDK_TALLWOOD ? LAND_WOOD : LAND_OPEN;
}

// The land code that names a place of land code `land` in the land in play (a world; null for none): the code a Log row or her page keeps,
// so it reads the same in any land, and the code the map card says the word of.
export function realm_land_written(world, land) {
  return land === LAND_OPEN && world !== null ? realm_open_land(realm_land_kind(world.realm, world.slot)) : land;
}

// The place of a first start's list a cell is, or -1.
export function realm_start_index(realm, cell) {
  for (let i = 0; i < realm.start_n; i++) if (realm.start_cell[i] === cell) return i;
  return -1;
}

// Can a walk cross into `cell` by what the realm holds: land that passes, not water, not an island (-1, off the map, never). A crossing
// also asks the side's own rule on the two places' levels (state/edge.mjs); the realm alone does not hold that.
export function realm_crossable(realm, cell) {
  return cell >= 0 && realm.pass[cell] !== 0 && realm.island[cell] === 0 && realm.water[cell] === 0 ? 1 : 0;
}

const SIDE_BIT = [FIT_N, FIT_S, FIT_W, FIT_E];   // the manifest's side order N, S, W, E: the walk's directions up, down, left, right

// The same from the manifest's kinds of the four sides (`kinds` null: all open) for a cell of an expedition that starts at `start` with
// `range`; the stones' warm choice asks it of places the game does not hold. `beside` (the world's, state/world.mjs): a side past the
// map's edge with the land beyond it in hand is shut by nothing: it opens as any side does.
export function fit_sides_of(cell, kinds, start, range, beside = null) {
  let sides = 0;
  for (let k = 0; k < 4; k++) {
    const across = realm_neighbour(cell, k);
    if (across < 0 && beside !== null && beside[k] !== null) continue;
    const kind = kinds ? kinds[k] : 0;
    if (kind !== 0 || across < 0 || realm_cheb(across, start) > range) sides |= SIDE_BIT[k];
  }
  return sides;
}
