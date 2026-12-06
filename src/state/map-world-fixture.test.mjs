// A fixture for the tests of the way over the map (state/map-way.mjs): the places a game holds as open meadow, or with a wall of water
// along one side, so that a crossing is open or not. Not a test: it is imported by tests, and holds none.
import { readFileSync } from 'node:fs';
import { tiles_load } from '../store/tiles.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { T_WATER } from '../data/walk.mjs';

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
