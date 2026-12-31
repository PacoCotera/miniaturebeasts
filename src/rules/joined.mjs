// Which tiles of the places in the Probe's reach join the flag's place: a tile has a walk back to it when steps on foot (walk_check, the
// grids' edge_landing across a side, the place across held and in reach) lead from it into the flag's place. No partner's help is asked
// (a Tuliko over mud or scree): the walk of the tier alone, so a route a partner opens is not counted (it only adds routes: a tile joined
// without her is joined with her). A pure read of the level records and the realm; writes nothing but its own scratch. The way in from
// the map uses it, which must not put him where no walk leads back (rules/landing.mjs).
import { DIR_DX, DIR_DY, DIR_COUNT, WHY_OPEN, WHY_EDGE, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { edge_landing, walk_check, walk_stands } from '../state/edge.mjs';
import { realm_neighbour, realm_crossable, realm_in_range } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';

const TILES = PLACE_MAX_W * PLACE_MAX_H;
const WAITING = 1;   // a tile that joins and has not been looked back from
const LOOKED = 2;   // a tile that joins and has been
const pool = new Array(MAP_CELLS).fill(null);   // the scratch of each place (by slot)
const joined = new Array(MAP_CELLS).fill(null);   // the same for the places in reach: not 0 where the tile joins the flag's place
const dirty = new Array(MAP_CELLS).fill(0);   // the places that hold a waiting tile
const stack = new Array(TILES).fill(0);   // the tiles of the place being looked back from, y * 256 + x
const height = [0];   // how many the stack holds

// A cell he can stand in: in reach and held. The map's arrows take him into a cell of water too, and a step across a side asks the cell
// it steps into to be land.
function open_cell(game, world, cell) {
  return cell >= 0 && realm_in_range(game, cell) && world_slot(world, cell) >= 0;
}

// A coordinate one step off a place of `size` tiles, brought onto the far side of a place of `other` tiles; one on the place stays.
function wrap(coord, size, other) {
  if (coord < 0) return other - 1;
  return coord >= size ? 0 : coord;
}

// The step toward dir from the tile before `here` (slot * 65536 + y * 256 + x) lands on it, inside the place: that tile joins as it does.
function look_inside(world, here, dir) {
  const slot = here >> 16;
  const lv = world.lv[slot];
  const from_x = (here & 255) - DIR_DX[dir];
  const from_y = ((here >> 8) & 255) - DIR_DY[dir];
  const tile = from_y * lv.grid.width + from_x;
  if (joined[slot][tile] !== 0 || !walk_stands(lv, from_x, from_y) || walk_check(lv, from_x, from_y, dir) !== WHY_OPEN) return;
  joined[slot][tile] = LOOKED;
  stack[height[0]] = from_y * 256 + from_x;
  height[0] += 1;
}

// The same across the side: the step toward dir from the place on the other side, into land, lands on tile `here`; the tile it comes
// from joins, waiting, and its place is dirty.
function look_across(game, world, here, dir) {
  const slot = here >> 16;
  const lv = world.lv[slot];
  const from = realm_neighbour(slot, dir ^ 1);
  if (!open_cell(game, world, from) || !realm_crossable(world.realm, slot)) return;
  const across = world.lv[from];
  const from_x = wrap((here & 255) - DIR_DX[dir], lv.grid.width, across.grid.width);
  const from_y = wrap(((here >> 8) & 255) - DIR_DY[dir], lv.grid.height, across.grid.height);
  if (from_x >= across.grid.width || from_y >= across.grid.height || joined[from][from_y * across.grid.width + from_x] !== 0) return;
  if (!walk_stands(across, from_x, from_y) || walk_check(across, from_x, from_y, dir) !== WHY_EDGE) return;
  if (edge_landing(across, lv, dir, from_y * 256 + from_x) !== (here & 65535)) return;
  joined[from][from_y * across.grid.width + from_x] = WAITING;
  dirty[from] = 1;
}

// Look back from every waiting tile of place `slot`, and from each tile that brings in, inside the place.
function look_back(game, world, slot) {
  const set = joined[slot];
  const width = world.lv[slot].grid.width;
  height[0] = 0;
  for (let tile = 0; tile < set.length; tile++) {
    if (set[tile] !== WAITING) continue;
    set[tile] = LOOKED;
    stack[height[0]] = ((tile / width) | 0) * 256 + (tile % width);
    height[0] += 1;
  }
  const lv = world.lv[slot];
  while (height[0] > 0) {
    height[0] -= 1;
    const here = slot * 65536 + stack[height[0]];
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const onto_x = (here & 255) - DIR_DX[dir];
      const onto_y = ((here >> 8) & 255) - DIR_DY[dir];
      if (onto_x >= 0 && onto_y >= 0 && onto_x < lv.grid.width && onto_y < lv.grid.height) look_inside(world, here, dir);
      else look_across(game, world, here, dir);
    }
  }
}

// Make the sets of the places in reach empty (null for the others) and put in, waiting, the tiles of the flag's own place he can stand on.
function joined_start(game, world) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    joined[cell] = null;
    dirty[cell] = 0;
    if (!open_cell(game, world, cell)) continue;
    if (pool[cell] === null) pool[cell] = new Uint8Array(TILES);
    joined[cell] = pool[cell].fill(0);
  }
  const flag = joined[game.start_cell];
  if (flag === null) return;
  const lv = world.lv[game.start_cell];
  for (let y = 0; y < lv.grid.height; y++) {
    for (let x = 0; x < lv.grid.width; x++) if (walk_stands(lv, x, y)) flag[y * lv.grid.width + x] = WAITING;
  }
  dirty[game.start_cell] = 1;
}

// The tiles that join the flag's place, as one array per place (by slot, indexed y * width + x, not 0 where the tile joins) for the places
// in reach; a place out of reach or not held has null. Every tile he can stand on in the flag's own place joins. The arrays are scratch:
// they hold until the next call.
export function joined_tiles(game, world) {
  joined_start(game, world);
  // backwards: each tile a step lands on takes the tile the step came from, place after place while one holds a waiting tile
  for (let again = 1; again === 1;) {
    again = 0;
    for (let cell = 0; cell < MAP_CELLS; cell++) {
      if (dirty[cell] === 0) continue;
      dirty[cell] = 0;
      look_back(game, world, cell);
      again = 1;
    }
  }
  return joined;
}
