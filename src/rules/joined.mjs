// Which tiles of the places in the Probe's reach join the flag's place: a tile has a walk back to it when steps on foot (walk_check, the
// grids' edge_landing across a side, the place across held and in reach) lead from it into the flag's place. joined_tiles (the way in from
// the map, which must not put him where no walk leads back: rules/landing.mjs, rules/expedition.mjs) asks the walk with the partner's help
// (a Tuliko over mud or scree, and the tiles he has trodden), as the walk itself will be asked once he is in. joined_places (the warm
// stones' order) asks the walk of the tier alone, so a route a partner opens is not counted there. A read of the level records, the realm
// and the game; writes nothing but its own scratch.
import { DIR_DX, DIR_DY, DIR_COUNT, WHY_OPEN, WHY_EDGE, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { MSG_NONE, MSG_NOT_ABOARD, MSG_NO_WAY_BACK, MSG_SHORE } from '../data/codes.mjs';
import { edge_landing, walk_check, walk_stands } from '../state/edge.mjs';
import { realm_neighbour, realm_crossable, realm_cheb, realm_in_range } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { soft_ask, partner_crosses } from '../state/soft.mjs';

const TILES = PLACE_MAX_W * PLACE_MAX_H;
const CLOSED = -2;   // a place the search leaves out: not in reach, or not held
const OPEN = -1;   // a place it may reach and has not
const WAITING = 1;   // a tile that joins and has not been looked back from
const LOOKED = 2;   // a tile that joins and has been
const pool = new Array(MAP_CELLS).fill(null);   // the scratch of each place (by slot)
const joined = new Array(MAP_CELLS).fill(null);   // the same for the places in reach: not 0 where the tile joins the flag's place
const dirty = new Array(MAP_CELLS).fill(0);   // the places that hold a waiting tile: 1 to look back from in this wave, 2 in the next
const stack = new Array(TILES).fill(0);   // the tiles of the place being looked back from, y * 256 + x
const height = [0];   // how many the stack holds
const places = new Array(MAP_CELLS).fill(CLOSED);   // by place: how many places a walk back to the flag's crosses (0 for the flag's)
// The walk's question for the place `slot` (and `across`, the place a step across a side lands in): null when the search asks no help (no
// game given), else the game's, so a partner's help counts.
function asks(game, slot, across = -1) {
  return game === null ? null : soft_ask(game, slot, across);
}

// A cell he can stand in: in reach and held. The map's arrows take him into a cell of water too, and a step across a side asks the cell
// it steps into to be land.
function open_cell(cell) {
  return cell >= 0 && places[cell] !== CLOSED;
}

// A coordinate one step off a place of `size` tiles, brought onto the far side of a place of `other` tiles; one on the place stays.
function wrap(coord, size, other) {
  if (coord < 0) return other - 1;
  return coord >= size ? 0 : coord;
}

// The step toward dir from the tile before `here` (slot * 65536 + y * 256 + x) lands on it, inside the place: that tile joins as it does.
function look_inside(world, here, dir, game) {
  const slot = here >> 16;
  const lv = world.lv[slot];
  const from_x = (here & 255) - DIR_DX[dir];
  const from_y = ((here >> 8) & 255) - DIR_DY[dir];
  const tile = from_y * lv.grid.width + from_x;
  if (joined[slot][tile] !== 0 || !walk_stands(lv, from_x, from_y, asks(game, slot))) return;
  if (walk_check(lv, from_x, from_y, dir, asks(game, slot)) !== WHY_OPEN) return;
  joined[slot][tile] = LOOKED;
  stack[height[0]] = from_y * 256 + from_x;
  height[0] += 1;
}

// The place `from` holds a tile that waits: it is looked back from in the next wave, one place further from the flag's than `slot`.
function place_waits(from, slot) {
  if (dirty[from] === 0) dirty[from] = 2;
  if (places[from] === OPEN) places[from] = places[slot] + 1;
}

// The same across the side: the step toward dir from the place on the other side, into land, lands on tile `here`; the tile it comes
// from joins, waiting, and its place is dirty.
function look_across(world, here, dir, game) {
  const slot = here >> 16;
  const lv = world.lv[slot];
  const from = realm_neighbour(slot, dir ^ 1);
  if (!open_cell(from) || !realm_crossable(world.realm, slot)) return;
  const across = world.lv[from];
  const from_x = wrap((here & 255) - DIR_DX[dir], lv.grid.width, across.grid.width);
  const from_y = wrap(((here >> 8) & 255) - DIR_DY[dir], lv.grid.height, across.grid.height);
  if (from_x >= across.grid.width || from_y >= across.grid.height || joined[from][from_y * across.grid.width + from_x] !== 0) return;
  if (!walk_stands(across, from_x, from_y, asks(game, from))) return;
  if (walk_check(across, from_x, from_y, dir, asks(game, from)) !== WHY_EDGE) return;
  if (edge_landing(across, lv, dir, from_y * 256 + from_x, asks(game, from, slot)) !== (here & 65535)) return;
  joined[from][from_y * across.grid.width + from_x] = WAITING;
  place_waits(from, slot);
}

// Look back from every waiting tile of place `slot`, and from each tile that brings in, inside the place.
function look_back(world, slot, game) {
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
      if (onto_x >= 0 && onto_y >= 0 && onto_x < lv.grid.width && onto_y < lv.grid.height) look_inside(world, here, dir, game);
      else look_across(world, here, dir, game);
    }
  }
}

// Make the sets of the places in reach empty (null for the others) and put in, waiting, the tiles of the flag's own place he can stand on.
function joined_start(world, start, range, game) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    joined[cell] = null;
    dirty[cell] = 0;
    places[cell] = CLOSED;
    if (realm_cheb(cell, start) > range || world_slot(world, cell) < 0) continue;
    if (pool[cell] === null) pool[cell] = new Uint8Array(TILES);
    joined[cell] = pool[cell].fill(0);
    places[cell] = OPEN;
  }
  const flag = joined[start];
  if (flag === null) return;
  const lv = world.lv[start];
  for (let y = 0; y < lv.grid.height; y++) {
    for (let x = 0; x < lv.grid.width; x++) if (walk_stands(lv, x, y, asks(game, start))) flag[y * lv.grid.width + x] = WAITING;
  }
  dirty[start] = 2;
  places[start] = 0;
}

// The search, wave after wave: each wave looks back from the places that hold a waiting tile, and the places it newly reaches are the next
// wave's, one place further from the flag's.
function joined_run(world, start, range, game) {
  joined_start(world, start, range, game);
  // backwards: each tile a step lands on takes the tile the step came from, place after place while one holds a waiting tile
  for (let again = 1; again === 1;) {
    again = 0;
    for (let cell = 0; cell < MAP_CELLS; cell++) if (dirty[cell] === 2) { dirty[cell] = 1; again = 1; }
    for (let cell = 0; cell < MAP_CELLS; cell++) {
      if (dirty[cell] !== 1) continue;
      dirty[cell] = 0;
      look_back(world, cell, game);
    }
  }
}

// The tiles that join the flag's place, as one array per place (by slot, indexed y * width + x, not 0 where the tile joins) for the places
// in reach; a place out of reach or not held has null. Every tile he can stand on in the flag's own place joins. The arrays are scratch:
// they hold until the next call.
export function joined_tiles(game, world) {
  joined_run(world, game.start_cell, game.range, game);
  return joined;
}

// After the last call of joined_tiles or joined_places: 1 when a walk on foot leads from some tile of the place back to the flag's place.
export function joined_back(cell) {
  return places[cell] >= 0 ? 1 : 0;
}

// Why the check button on the reach view would not let him into the place of the cell he stands in, as the line's code, or MSG_NONE when it
// would: on the flag's land, away from the flag's place, one with no walk back to the flag is refused (water: its own line).
export function joined_refusal(game, world) {
  if (world_slot(world, game.cell) < 0) return MSG_NOT_ABOARD;
  if (world !== game.world || game.cell === game.start_cell) return MSG_NONE;
  joined_tiles(game, world);
  if (joined_back(game.cell) === 1) return MSG_NONE;
  return realm_crossable(world.realm, game.cell) ? MSG_NO_WAY_BACK : MSG_SHORE;
}

// How many places a walk crosses to come from each place of the reach of `start` (within `range`) to the flag's place: the fewest, by the
// same walk as joined_tiles (the flag's own place 0), -1 for a place no walk leads back from, one not held or out of the reach. By place
// (realm cell); the array is scratch and holds until the next call of this or joined_tiles.
export function joined_places(world, start, range) {
  joined_run(world, start, range, null);
  return places;
}

// The tile (place * 65536 + y * 256 + x) a step toward `dir` from the tile `at` (the same form) lands on, going forward as he presses:
// inside the place, or across a side into a place held and in the Probe's reach; -1 where the step is refused.
function reach_step(game, at, dir) {
  const world = game.world;
  const slot = at >> 16;
  const x = at & 255;
  const y = (at >> 8) & 255;
  const lv = world.lv[slot];
  const why = walk_check(lv, x, y, dir, soft_ask(game, slot));
  if (why === WHY_OPEN) return slot * 65536 + (y + DIR_DY[dir]) * 256 + x + DIR_DX[dir];
  if (why !== WHY_EDGE) return -1;
  const cell = realm_neighbour(slot, dir);
  if (cell < 0 || world_slot(world, cell) < 0 || realm_in_range(game, cell) === 0 || !realm_crossable(world.realm, cell)) return -1;
  const land = edge_landing(lv, world.lv[cell], dir, y * 256 + x, soft_ask(game, slot, cell));
  return land < 0 ? -1 : cell * 65536 + land;
}

// The walk forward from the tile he stands on (`first`): [world, key, tiles it reaches], asked once per game and kept until
// he stands elsewhere, in another place, or the partner's help changes (the top line asks many times a press, also while he stands still).
const reached = new WeakMap();

function reach_fill(game, first, key) {
  const tiles = new Set([first]);
  const queue = [first];
  for (let head = 0; head < queue.length; head++) {
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const to = reach_step(game, queue[head], dir);
      if (to >= 0 && !tiles.has(to)) { tiles.add(to); queue.push(to); }
    }
  }
  reached.set(game, [game.world, key, tiles]);
  return tiles;
}

// Does the kept walk `tiles` reach the tile (x, y) of his own place?
function reach_has(game, tiles, x, y) {
  return x >= 0 && x < 256 && y >= 0 && y < 256 && tiles.has(game.slot * 65536 + y * 256 + x);
}

// 1 when a walk forward from the tile he stands on reaches a tile beside (tx, ty) of his own place (or he stands beside it), else 0: the
// walk joined_tiles asks backwards, asked forwards from him, with the partner's help. 1 too where he has no world or place:
// the question is not his to ask. The top line asks it of a Loika before it points at her (rules/follow.mjs).
export function joined_reaches(game, tx, ty) {
  if (game.world === null || game.phase !== PHASE_PLACE) return 1;
  const first = game.slot * 65536 + game.y * 256 + game.x;
  const key = first * 2 + partner_crosses(game);
  const [kept_world, kept_key, kept_tiles] = reached.get(game) ?? [null, -1, null];
  const tiles = kept_world === game.world && kept_key === key ? kept_tiles : reach_fill(game, first, key);
  let beside = reach_has(game, tiles, tx, ty);
  for (let dir = 0; dir < DIR_COUNT; dir++) beside = beside || reach_has(game, tiles, tx + DIR_DX[dir], ty + DIR_DY[dir]);
  return beside ? 1 : 0;
}
