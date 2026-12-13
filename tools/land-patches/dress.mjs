// The dressing of a patch whose ground is mostly rock or wood floor (render.mjs calls it; a meadow patch is not touched).
// The baked places dress their grass with a scatter (src/land/decor-scatter.mjs: clusters of flowers and tufts, flecks between) and leave
// rock and wood floor with a few pebbles and boulders. Here the patch's own picture is dressed with the pieces the world's picture set
// already holds (assets/tiles/tileset.json: rocks, boulders, pebbles, dry tufts, heather, thorn, shrubs, stumps, leaves, trees, reeds),
// placed by the same idea as the grass: clusters of one kind that thin out, singles between, pieces never on one another. Nothing is
// drawn by code and there is no new picture. In the order render.mjs calls it:
//   plan_of      whether the patch is dressed (rock a fifth or more, or wood floor a fifteenth or more, or a water home) and which
//                sand squares grass rings
//   edit_layers  before the draw: the bank the grass shore has, laid on rock shore from the same tile set; ringed sand taken off
//   paint        after the draw (dress-paint.mjs): lighter and darker areas of rock, groups of boulders,
//                then the pieces, the reeds and the trees
import { APRON } from '../../src/data/walk.mjs';
import { PATCH_COLS, PATCH_ROWS, EMPTY, tile_ground } from './dress-field.mjs';

export const ROCK_SHARE = 1 / 5;     // the meadow rule's "grey under a fifth": from a fifth the patch is rock ground
export const FLOOR_SHARE = 1 / 15;   // wood floor from a fifteenth (the shipped meadows hold at most 0.05, shares_of)

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const RING_OK = 'ghx';   // the neighbours a ringed sand square may have besides sand: grass, shore, blocked
const RING_MAX = 60;

// the neighbours of a sand tile: new sand goes on the todo list; false when one is not sand, grass, shore or blocked
function sand_sides(rows, seen, todo, [cx, cy]) {
  let ringed = true;
  for (const [dx, dy] of SIDES) {
    const letter = rows[cy + dy]?.[cx + dx], key = (cy + dy) * PATCH_COLS + cx + dx;
    if (letter === 'p') {
      if (!seen.has(key)) { seen.add(key); todo.push([cx + dx, cy + dy]); }
    } else if (letter === undefined || !RING_OK.includes(letter)) {
      ringed = false;
    }
  }
  return ringed;
}

// the run of path tiles from (x, y): its tiles, and whether grass, shore or blocked tiles ring it (none on the patch's edge)
function sand_run(rows, seen, start) {
  const body = [], todo = [start];
  let ringed = true;
  seen.add(start[1] * PATCH_COLS + start[0]);
  while (todo.length) {
    const cell = todo.pop(), [cx, cy] = cell;
    body.push(cell);
    if (cx === 0 || cy === 0 || cx === PATCH_COLS - 1 || cy === PATCH_ROWS - 1) ringed = false;
    if (!sand_sides(rows, seen, todo, cell)) ringed = false;
  }
  return { body, ringed };
}

// the sand squares ringed by grass: a run of path tiles off the patch's edge whose every side neighbour is grass, shore or blocked
function ringed_sand(rows) {
  const seen = new Set(), found = [];
  for (let y = 0; y < PATCH_ROWS; y++) {
    for (let x = 0; x < PATCH_COLS; x++) {
      if (rows[y][x] !== 'p' || seen.has(y * PATCH_COLS + x)) continue;
      const { body, ringed } = sand_run(rows, seen, [x, y]);
      if (ringed && body.length <= RING_MAX) found.push(...body);
    }
  }
  return found;
}

// the share of the patch that is rock ground and the share that is wood floor
export function shares_of(rows, plane, pal) {
  const rock = rows.join('').split('r').length - 1;
  let floor = 0;
  for (let ty = 0; ty < PATCH_ROWS; ty++) {
    for (let tx = 0; tx < PATCH_COLS; tx++) if (rows[ty][tx] === 'g' && tile_ground(plane, pal, tx, ty) === 'floor') floor++;
  }
  return { rock: rock / (PATCH_COLS * PATCH_ROWS), floor: floor / (PATCH_COLS * PATCH_ROWS) };
}

// the patches that are a water home (seed-cell): dressed as a riverbank (dress-water.mjs) whatever their ground
export const WATER_HOMES = new Set(['4-7']);

// null: a meadow, left as it is. Else what to do. plane: the ground plane of the first draw (palette numbers, PW wide); rows: its classes;
// water: the patch is a water home.
export function plan_of(rows, plane, pal, water = false) {
  const share = shares_of(rows, plane, pal);
  const plan = { rock: share.rock >= ROCK_SHARE, floor: share.floor >= FLOOR_SHARE, water };
  if (!plan.rock && !plan.floor && !plan.water) return null;
  plan.ring = plan.rock || plan.floor ? ringed_sand(rows) : [];
  return plan;
}

// ---- before the draw: the place's own ground tiles (place.layer: layers of (width + 2 apron + 1) x (height + 2 apron + 1) points) ----
// the tile ids of tileset.json: pair 24 (rock over water, ids 197 to 210) and pair 14 (the bank over water, 100 to 113) have the same
// corner patterns in the same order; sand is 37 to 65, its soft top edge 114 to 127; 99 is a full tile of grass
const ROCK_EDGE_FROM = 197, ROCK_EDGE_TO = 210, BANK_FROM = 100;
const SAND_FROM = 37, SAND_TO = 65, SAND_TOP_FROM = 114, SAND_TOP_TO = 127, GRASS_FULL = 99;

// where the layers' points are in place.layer
function grid_of(place) {
  const cols = place.width + 2 * place.apron + 1, rows = place.height + 2 * place.apron + 1;
  return { cols, rows, points: cols * rows };
}
const slot_of = (grid, layer, i, j) => layer * grid.points + j * grid.cols + i;

// the bank over each rock-over-water edge, in the layer above it when that holds nothing
function bank_over(place, grid, i, j) {
  for (let layer = 0; layer + 1 < place.layer_n; layer++) {
    const id = place.layer[slot_of(grid, layer, i, j)], above = slot_of(grid, layer + 1, i, j);
    if (id < ROCK_EDGE_FROM || id > ROCK_EDGE_TO || place.layer[above] !== EMPTY) continue;
    place.layer[above] = id - ROCK_EDGE_FROM + BANK_FROM;
  }
}

// one point of a ringed sand square: grass in the base layer, the sand edges above it taken off
function ungrass_point(place, grid, i, j) {
  const base = slot_of(grid, 0, i, j);
  if (place.layer[base] >= SAND_FROM && place.layer[base] <= SAND_TO) place.layer[base] = GRASS_FULL;
  for (let layer = 1; layer < place.layer_n; layer++) {
    const slot = slot_of(grid, layer, i, j), id = place.layer[slot];
    if ((id >= SAND_TOP_FROM && id <= SAND_TOP_TO) || (id > SAND_FROM && id <= SAND_TO)) place.layer[slot] = EMPTY;
  }
}

// the ringed sand squares that are on this place: each is two by two points
function ungrass_ring(place, grid, half, ring) {
  for (const [x, y] of ring) {
    const tx = x - half * 24;
    if (tx < 0 || tx >= place.width) continue;
    for (let j = y + APRON; j <= y + APRON + 1; j++) {
      for (let i = tx + APRON; i <= tx + APRON + 1; i++) ungrass_point(place, grid, i, j);
    }
  }
}

// half: 0 the left place of the patch, 1 the right. Writes into the place record, which only this draw reads.
export function edit_layers(place, half, plan) {
  const grid = grid_of(place);
  if (plan.rock) {
    for (let j = 0; j < grid.rows; j++) for (let i = 0; i < grid.cols; i++) bank_over(place, grid, i, j);
  }
  ungrass_ring(place, grid, half, plan.ring);
}
