// A fixture for the tests of the way over the map (state/map-way.mjs): the places a game holds as open meadow, or with a wall of water
// along one side, so that a crossing is open or not. Not a test: it is imported by tests, and holds none.
import { readFileSync } from 'node:fs';
import { tiles_load } from '../store/tiles.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { T_WATER } from '../data/walk.mjs';
import { world_new, world_add } from './world.mjs';
import { expedition_start, expedition_press } from '../rules/expedition.mjs';
import { game_new } from './game.mjs';
import { ACT_CONFIRM, ACT_RIGHT } from '../data/codes.mjs';

const TILES = tiles_load(new Uint8Array(readFileSync(new URL('../../baked/pack/tiles.pack', import.meta.url).pathname)));
const W = 6;
const H = 5;

// A place of open meadow; `water`: the columns, from the east side, that are water (so its east side is shut).
function level_of(water) {
  const place = place_hand(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) place.tiles[y * W + x] = x >= W - water ? T_WATER : 0;
  return level_make(place, TILES.set.blocked);
}

// Gives `game` a world that holds the places `cells` as open meadow, the Probe reaching every place from the start cell `start`; the places
// in `shut_east` have their east side shut by water. The world's other fields stay as they were.
export function world_hold(game, cells, shut_east = [], start = cells[0]) {
  if (game.world === null) game.world = {};
  game.world.lv = new Array(MAP_CELLS).fill(null);
  for (const cell of cells) game.world.lv[cell] = level_of(shut_east.includes(cell) ? 2 : 0);
  game.start_cell = start;
  game.range = MAP_CELLS;
}

export const FIRST = 5;   // the realm's start cell; the row runs east from it: FIRST to FIRST + 3

function open_place() {
  const p = place_hand(12, 10);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  return level_make(p, Uint8Array.from([0, 1, 0, 0, 0, T_WATER === 5 ? 1 : 0]));
}

function realm_make() {
  const named = new Int16Array(64).fill(-1);
  return {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1),
    island: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS),
    blocks: new Uint8Array(MAP_CELLS * 16), fade: new Uint8Array(48), range: 2,
    start_n: 1, start_cell: Int16Array.from([FIRST, -1, -1, -1, -1, -1, -1, -1]),
    reach: new Int16Array(8 * 25).fill(-1), reach_n: new Uint8Array(8), named, named_n: new Uint8Array(8),
    col_ink: 1, col_night: 2, col_void: 0, col_sea: 21, col_slate: 3,
    col_bone: 7, col_orange: 39, col_amber: 40, col_cream: 43, col_white: 8, col_stone: 4,
  };
}

// On the reach view at the east end of the row, having walked all of it from the west end; the Probe reaches the whole row.
export function walked_row() {
  const world = world_new(realm_make());
  for (let c = FIRST; c <= FIRST + 3; c++) world_add(world, c, open_place());
  const game = game_new();
  expedition_start(game, world);
  expedition_press(game, world, ACT_CONFIRM);
  game.world = world;
  game.range = 9;
  for (let c = FIRST; c < FIRST + 3; c++) expedition_press(game, world, ACT_RIGHT);
  return { game, world };
}
