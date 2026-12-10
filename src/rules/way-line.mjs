// The tiles of a way on foot, for the map to draw over the way's places (state/map-way.mjs): a read-only query. A drawn way is a promise,
// so the line is made of steps he can take: inside a place the walk's own test (rules/walk.mjs walk_check), from one place to the next the
// side's own landing (state/edge.mjs edge_landing), over the places of the way only. Where he has no such steps there is no way drawn:
// the places and the line are none. Nothing is written but the caller's own records.
import { DIR_COUNT, DIR_DX, DIR_DY, WHY_OPEN } from '../data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { grid_holds } from '../state/grid.mjs';
import { edge_landing } from '../state/edge.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { walk_check, walk_stands } from './walk.mjs';
import { map_way_places } from '../state/map-way.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

const STRIDE = MAPFILE_TILES_W * MAPFILE_TILES_H;
// The most places a line runs through: the 17 a reach of 4 places allows, and one over.
const LINE_PLACES = 18;
export const LINE_TILES = 1024;                         // the most tiles of a line
const NOT_REACHED = 65535;
const entered_from = new Uint16Array(LINE_PLACES * STRIDE);   // the node each node was entered from (the first from itself)
const frontier = new Uint16Array(LINE_PLACES * STRIDE);
const on_foot = { game: null, way: null, places: 0 };   // the search's own: the game, the places of the way and how many

// A record for the tiles of a way on foot: how many, and for each the place's number in the way and the tile's column and row in it.
export function way_line_new() {
  return { count: 0, place: new Uint8Array(LINE_TILES), x: new Uint8Array(LINE_TILES), y: new Uint8Array(LINE_TILES) };
}

const node_of = (place, x, y) => place * STRIDE + y * MAPFILE_TILES_W + x;
const node_place = (node) => (node / STRIDE) | 0;
const node_x = (node) => (node % STRIDE) % MAPFILE_TILES_W;
const node_y = (node) => ((node % STRIDE) / MAPFILE_TILES_W) | 0;

// The node of the tile of the way's place `at` nearest its middle (the square distance), or -1 where there is none: of the tiles he can
// stand on, or with `reached` 1 of the tiles the search reached.
function middle_nearest(game, way, at, reached) {
  const lv = game.world.lv[way[at]];
  let best = -1;
  let best_d = 0;
  for (let y = 0; y < lv.grid.height; y++) {
    for (let x = 0; x < lv.grid.width; x++) {
      const dx = 2 * x + 1 - lv.grid.width;
      const dy = 2 * y + 1 - lv.grid.height;
      const fits = reached === 1 ? entered_from[node_of(at, x, y)] !== NOT_REACHED : walk_stands(lv, x, y);
      if (!fits || (best >= 0 && dx * dx + dy * dy >= best_d)) continue;
      best = node_of(at, x, y);
      best_d = dx * dx + dy * dy;
    }
  }
  return best;
}

// The node a step from `node` toward `dir` leads to, or -1: inside the place by the walk's test, across its edge into the way's next or
// previous place by the side's landing.
function step_to(search, node, dir) {
  const { game, way, places } = search;
  const here = node_place(node);
  const lv = game.world.lv[way[here]];
  const x = node_x(node) + DIR_DX[dir];
  const y = node_y(node) + DIR_DY[dir];
  if (grid_holds(lv.grid, x, y)) return walk_check(lv, node_x(node), node_y(node), dir) === WHY_OPEN ? node_of(here, x, y) : -1;
  const beyond = realm_neighbour(way[here], dir);
  const there = here + 1 < places && way[here + 1] === beyond ? here + 1 : (here > 0 && way[here - 1] === beyond ? here - 1 : -1);
  if (there < 0) return -1;
  const into = game.world.lv[way[there]];
  const landing = edge_landing(lv, into, dir, node_x(node), node_y(node));
  return landing < 0 || !walk_stands(into, landing & 255, landing >> 8) ? -1 : node_of(there, landing & 255, landing >> 8);
}

// Breadth first from the node `start` over the tiles of the way's places; fills `entered_from`.
function walk_search(search, start) {
  entered_from.fill(NOT_REACHED, 0, search.places * STRIDE);
  entered_from[start] = start;
  let head = 0;
  let tail = 0;
  frontier[tail++] = start;
  while (head < tail) {
    const node = frontier[head++];
    for (let dir = 0; dir < DIR_COUNT; dir++) {
      const next = step_to(search, node, dir);
      if (next < 0 || entered_from[next] !== NOT_REACHED) continue;
      entered_from[next] = node;
      frontier[tail++] = next;
    }
  }
}

// Fills `line` (way_line_new's) with the steps of the way on foot over the places `way` (`way_n` of them, his place first and the target's
// last): from the tile nearest the middle of his place that he can stand on to the tile of the target's place nearest its middle that the
// steps reach. Returns how many tiles; 0 where there is no way on foot, the way has one place, or it is longer than the line holds.
function walk_line(game, way, way_n, line) {
  line.count = 0;
  const from = way_n < 2 || way_n > LINE_PLACES ? -1 : middle_nearest(game, way, 0, 0);
  if (from < 0) return 0;
  on_foot.game = game;
  on_foot.way = way;
  on_foot.places = way_n;
  walk_search(on_foot, from);
  const goal = middle_nearest(game, way, way_n - 1, 1);
  let steps = 0;
  for (let node = goal; goal >= 0 && node !== from; node = entered_from[node]) steps++;
  if (goal < 0 || steps >= LINE_TILES) return 0;
  line.count = steps + 1;
  for (let node = goal, at = steps; at >= 0; node = entered_from[node], at--) {
    line.place[at] = node_place(node);
    line.x[at] = node_x(node);
    line.y[at] = node_y(node);
  }
  return line.count;
}

// Fills `way` (an Int16Array of MAP_CELLS) with the places of the way from `from` to `to` (state/map-way.mjs) and `line` with its tiles on
// foot, and returns how many places: 0 where no way is known or its places have none he can walk, with no line.
export function way_drawn_places(game, from, to, way, line) {
  line.count = 0;
  const places = map_way_places(game, from, to, way);
  return places === 1 || (places > 1 && walk_line(game, way, places, line) > 0) ? places : 0;
}

const scratch_way = new Int16Array(MAP_CELLS);
const scratch_line = way_line_new();

// Whether the map would draw a way from the place `from` to the place `to`: one is known, and he can walk it. The card says it so.
export function way_drawn(game, from, to) {
  return way_drawn_places(game, from, to, scratch_way, scratch_line) > 0 ? 1 : 0;
}
