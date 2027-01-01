// The tiles of a way on foot, for the map to draw over the way's places (state/map-way.mjs): a read-only query. A drawn way is a promise,
// so the line is made of steps he can take: inside a place the walk's own test (state/edge.mjs walk_check), from one place to the next
// the side's own landing (state/edge.mjs edge_landing), over the places of the way only, one place at a time. Where he has no such steps
// there is no way drawn: the places and the line are none. Nothing is written but the caller's own records.
import { DIR_COUNT, DIR_DX, DIR_DY, WHY_OPEN } from '../data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { grid_holds } from './grid.mjs';
import { realm_neighbour } from './realm.mjs';
import { walk_check, walk_stands, edge_landing } from './edge.mjs';
import { soft_ask } from './soft.mjs';
import { map_way_places, shut_new, shut_add, SHUT_NONE } from './map-way.mjs';
import { MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';

const STRIDE = MAPFILE_TILES_W * MAPFILE_TILES_H;
const REACH_BYTES = (STRIDE + 7) >> 3;
// The most places a line runs through: the 17 a reach of 4 places allows, and one over.
const LINE_PLACES = 18;
export const LINE_TILES = 1024;                         // the most tiles of a line
const NOT_REACHED = 65535;
// One place's search, reused place by place: the tile each tile was entered from (a first tile from itself), and the queue.
const entered_from = new Uint16Array(STRIDE);
const queue = new Uint16Array(STRIDE);
// The tiles each place of the way reached, one bit a tile.
const reached = new Uint8Array(LINE_PLACES * REACH_BYTES);
// The search's own: the game, the places of the way, how many, the queue's first tiles.
const on_foot = { game: null, way: null, places: 0, seeds: 0 };
// The crossings of places that proved to have no steps across them, kept while one way is asked for.
const shut = shut_new();

// A record for the tiles of a way on foot: how many, and for each the place's number in the way and the tile's column and row in it.
export function way_line_new() {
  return { count: 0, place: new Uint8Array(LINE_TILES), x: new Uint8Array(LINE_TILES), y: new Uint8Array(LINE_TILES) };
}

const tile_x = (tile) => tile % MAPFILE_TILES_W;
const tile_y = (tile) => (tile / MAPFILE_TILES_W) | 0;
const reached_bit = (at, tile) => (reached[at * REACH_BYTES + (tile >> 3)] >> (tile & 7)) & 1;
const reached_set = (at, tile) => { reached[at * REACH_BYTES + (tile >> 3)] |= 1 << (tile & 7); };
const place_lv = (search, at) => search.game.world.lv[search.way[at]];

// The tile of the way's place `at` nearest its middle (the square distance), or -1 where there is none: of the tiles he can stand on, or
// with `by_reach` 1 of the tiles the search reached.
function middle_nearest(search, at, by_reach) {
  const lv = place_lv(search, at);
  let best = -1;
  let best_d = 0;
  for (let y = 0; y < lv.grid.height; y++) {
    for (let x = 0; x < lv.grid.width; x++) {
      const dx = 2 * x + 1 - lv.grid.width;
      const dy = 2 * y + 1 - lv.grid.height;
      const tile = y * MAPFILE_TILES_W + x;
      const fits = by_reach === 1 ? reached_bit(at, tile) === 1 : walk_stands(lv, x, y, soft_ask(search.game, search.way[at]));
      if (!fits || (best >= 0 && dx * dx + dy * dy >= best_d)) continue;
      best = tile;
      best_d = dx * dx + dy * dy;
    }
  }
  return best;
}

// The tile a step from `tile` of the place `at` toward `dir` leads to inside that place by the walk's test, or -1.
function step_inside(search, at, tile, dir) {
  const lv = place_lv(search, at);
  const x = tile_x(tile) + DIR_DX[dir];
  const y = tile_y(tile) + DIR_DY[dir];
  const ask = soft_ask(search.game, search.way[at]);
  return grid_holds(lv.grid, x, y) && walk_check(lv, tile_x(tile), tile_y(tile), dir, ask) === WHY_OPEN ? y * MAPFILE_TILES_W + x : -1;
}

// The tile of the place after `at` a step from `tile` of the place `at` toward `dir` lands on across the edge by the side's landing, or -1.
function step_across(search, at, tile, dir) {
  const lv = place_lv(search, at);
  const x = tile_x(tile) + DIR_DX[dir];
  const y = tile_y(tile) + DIR_DY[dir];
  if (grid_holds(lv.grid, x, y) || realm_neighbour(search.way[at], dir) !== search.way[at + 1]) return -1;
  const other = place_lv(search, at + 1);
  const ask = soft_ask(search.game, search.way[at], search.way[at + 1]);
  const landing = edge_landing(lv, other, dir, tile_y(tile) * 256 + tile_x(tile), ask);
  if (landing < 0) return -1;
  ask.here = ask.across;   // the landing tile is asked in the place after
  return walk_stands(other, landing & 255, landing >> 8, ask) ? (landing >> 8) * MAPFILE_TILES_W + (landing & 255) : -1;
}

// Whether the search reached `tile` of the place `at`, a tile inside that place.
function reached_inside(search, at, tile) {
  const lv = place_lv(search, at);
  return reached_bit(at, tile) === 1 && tile_x(tile) < lv.grid.width && tile_y(tile) < lv.grid.height;
}

// The tile the way on foot starts on: the tile he stands on when he is on foot in the first place (the middle of a place can lie across
// water or rock from the side he came in by, and he walked from there to here), else the tile of the first place nearest its middle.
function first_tile(search) {
  const game = search.game;
  const lv = place_lv(search, 0);
  const own = game.phase === PHASE_PLACE && game.cell === search.way[0] && walk_stands(lv, game.x, game.y, soft_ask(game, game.cell));
  return own ? game.y * MAPFILE_TILES_W + game.x : middle_nearest(search, 0, 0);
}

// Puts the first tile in the queue, if he can stand on any.
function seed_first(search) {
  const first = first_tile(search);
  if (first >= 0) { entered_from[first] = first; queue[search.seeds++] = first; }
}

// Queues the tiles of the place after `at` that a step from `tile` of `at` lands on. With `want` a tile there, queues none and returns 1
// where a step lands on it.
function seed_from(search, at, tile, want) {
  for (let dir = 0; dir < DIR_COUNT; dir++) {
    const next = step_across(search, at, tile, dir);
    if (next < 0) continue;
    if (want === next) return 1;
    if (want >= 0 || entered_from[next] !== NOT_REACHED) continue;
    entered_from[next] = next;
    queue[search.seeds++] = next;
  }
  return 0;
}

// Puts the first tiles of the place `at` in the queue: the first tile (first_tile) of the first place, else the tiles the place before
// reached lands on. With `want` a tile of `at`, instead returns the tile of the place before that lands on it, or -1.
function seed_place(search, at, want) {
  entered_from.fill(NOT_REACHED);
  search.seeds = 0;
  if (at === 0) seed_first(search);
  for (let tile = 0; at > 0 && tile < STRIDE; tile++) {
    if (reached_inside(search, at - 1, tile) && seed_from(search, at - 1, tile, want) === 1) return tile;
  }
  return -1;
}

// Breadth first from the seeds over the tiles of the place `at` alone; fills `entered_from` and marks the tiles reached.
function search_place(search, at) {
  let head = 0;
  let tail = search.seeds;
  while (head < tail) {
    const tile = queue[head++];
    reached_set(at, tile);
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const next = step_inside(search, at, tile, dir);
      if (next < 0 || entered_from[next] !== NOT_REACHED) continue;
      entered_from[next] = tile;
      queue[tail++] = next;
    }
  }
}

// Writes into `line` the tiles of the way from the tile `goal` of the last place back to his place (the last tile first), place by place:
// each place's search is made again for its own steps. Returns how many tiles, or 0 where there are more than the line holds.
function trace_back(search, goal, line) {
  let tile = goal;
  let count = 0;
  for (let at = search.places - 1; at >= 0; at--) {
    seed_place(search, at, -1);
    search_place(search, at);
    for (;;) {
      if (count >= LINE_TILES) return 0;
      line.place[count] = at;
      line.x[count] = tile_x(tile);
      line.y[count] = tile_y(tile);
      count++;
      if (entered_from[tile] === tile) break;
      tile = entered_from[tile];
    }
    if (at > 0) tile = seed_place(search, at, tile);
  }
  return count;
}

function reverse_line(line) {
  for (let low = 0, high = line.count - 1; low < high; low++, high--) {
    for (const field of [line.place, line.x, line.y]) {
      const kept = field[low];
      field[low] = field[high];
      field[high] = kept;
    }
  }
}

// Fills `line` (way_line_new's) with the steps of the way on foot over the places `way` (`way_n` of them, his place first and the target's
// last): from the tile he stands on (on foot in his place; else the tile nearest the middle of his place that he can stand on) to the tile
// of the target's place nearest its middle that the steps reach. Returns how many tiles; 0 where there is no way on foot to be asked for
// again (his place has no ground to stand on, the way has one place, or it is longer than the line holds); minus the number of the place
// no step of the place before lands in.
function walk_line(game, way, way_n, line) {
  line.count = 0;
  if (way_n < 2 || way_n > LINE_PLACES) return 0;
  on_foot.game = game;
  on_foot.way = way;
  on_foot.places = way_n;
  reached.fill(0);
  for (let at = 0; at < way_n; at++) {
    seed_place(on_foot, at, -1);
    if (on_foot.seeds === 0) return -at;
    search_place(on_foot, at);
  }
  const goal = middle_nearest(on_foot, way_n - 1, 1);
  line.count = goal < 0 ? 0 : trace_back(on_foot, goal, line);
  reverse_line(line);
  return line.count;
}

// Fills `way` (an Int16Array of MAP_CELLS) with the places of the way from `from` to `to` (state/map-way.mjs) and `line` with its tiles on
// foot, and returns how many places: 0 where no way is known or none of the ways has steps he can take, with no line. A way whose steps
// stop at a crossing (no step of the place before lands in the next) has that crossing shut and the way is asked for again, over other
// places, until the list of shut crossings is full.
export function way_drawn_places(game, from, to, way, line) {
  line.count = 0;
  shut.fill(SHUT_NONE);
  for (;;) {
    const places = map_way_places(game, from, to, way, shut);
    if (places < 2) return places;
    const tiles = walk_line(game, way, places, line);
    if (tiles > 0) return places;
    if (tiles === 0 || shut_add(shut, way[-tiles - 1], way[-tiles]) === 0) return 0;
  }
}

const scratch_way = new Int16Array(MAP_CELLS);
const scratch_line = way_line_new();

// How many places the way the map would draw from the place `from` to the place `to` has: 0 where none is known or he cannot walk it,
// which is what the card of the target says too.
export function way_drawn(game, from, to) {
  return way_drawn_places(game, from, to, scratch_way, scratch_line);
}
