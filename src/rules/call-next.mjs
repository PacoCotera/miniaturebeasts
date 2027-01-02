// The Call does not stop at the place's edge: its round also lifts the veil of the cells next door that the Probe's reach names (and of any
// neighbour he stands at the edge of), and the message box says so. The reference's callNextDoor, in whole numbers: a neighbour's tile
// lifts when its squared distance from the explorer, in the place's own tile coordinates, is within r * r + r. Writes only through state/
// (the neighbours' rows, the cells the map shows); returns whether the round reached into any neighbour.
import { realm_cell_by, realm_land_kind } from '../state/realm.mjs';
import { MSG_NEXT_DOOR } from '../data/codes.mjs';
import { NOTE_PRI_PLAIN } from '../data/day.mjs';
import { game_cell_lift, game_set_msg, game_is_named, game_place } from '../state/game.mjs';
import { game_sweep_mark_read } from '../state/sweep-find.mjs';
import { game_knoll_read } from '../state/landmark-gift.mjs';
import { sweep_show } from './sweep.mjs';
import { landmark_found_kind } from './signs-marks.mjs';
import { LANDMARK_WINDSTEP } from '../data/marks.mjs';
import { LANDK_HILLS } from '../data/map.mjs';
import { APRON } from '../data/walk.mjs';
import { pods_call_find } from './pods.mjs';
import { notes_loudest } from './notes.mjs';
// The eight neighbours, as the reference's PEEK_DIRS.
const PEEK_DX = [0, 0, -1, 1, -1, 1, -1, 1];
const PEEK_DY = [-1, 1, 0, 0, -1, -1, 1, 1];

// The tiles of the neighbour `cell` (in direction `peek` of the PEEK_ tables from the explorer's) that the round of radius r reaches; each
// is lifted. Returns how many tiles are within the round.
function lift_neighbour(game, grid, cell, peek, radius) {
  const limit = radius * radius + radius;
  const ox = PEEK_DX[peek] * grid.width;
  const oy = PEEK_DY[peek] * grid.height;
  let within = 0;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const ddx = x + ox - game.x;
      const ddy = y + oy - game.y;
      if (ddx * ddx + ddy * ddy > limit) continue;
      within += 1;
      game_cell_lift(game, cell, x, y);
    }
  }
  return within;
}

// Whether he stands on the edge of the place that faces direction `peek` (a corner for a diagonal).
function at_edge_toward(game, grid, peek) {
  const at_x = PEEK_DX[peek] < 0 ? game.x === 0 : PEEK_DX[peek] > 0 ? game.x === grid.width - 1 : true;
  const at_y = PEEK_DY[peek] < 0 ? game.y === 0 : PEEK_DY[peek] > 0 ? game.y === grid.height - 1 : true;
  return at_x && at_y;
}

// The round into one neighbour: its tiles lift, a hidden pod in the round is found (the wave goes on past the edge: the reference's
// nextDoorFinds) and the map shows the cell. Returns 1 when the round reached a cell he could be in (not open water without a pass).
function call_into(game, world, cell, peek, radius) {
  const grid = world.lv[game.slot].grid;
  if (lift_neighbour(game, grid, cell, peek, radius) === 0) return 0;
  pods_call_find(game_place(game, cell), game.x - PEEK_DX[peek] * grid.width, game.y - PEEK_DY[peek] * grid.height, radius);
  sweep_show(game, cell);
  return !world.realm.water[cell] || world.realm.pass[cell] ? 1 : 0;
}

// The Probe reads the eight places round the explorer as a sweep reads a place: the map shows them with their signs.
function read_eight(game, world) {
  for (let peek = 0; peek < 8; peek++) {
    const cell = realm_cell_by(game.cell, PEEK_DX[peek], PEEK_DY[peek]);
    if (cell >= 0 && (!world.realm.water[cell] || world.realm.pass[cell])) {
      game_sweep_mark_read(game, cell);
      sweep_show(game, cell);
    }
  }
}

// Beside a found Windstep the Probe reads the eight places round it: on the landmark's walk tile or any of the eight round it
// (the map file's tile is the picture's, one apron in; the tree stands on the walk tile, so he stands beside it).
export function gift_windstep(game, world) {
  if (landmark_found_kind(game, game.cell) !== LANDMARK_WINDSTEP) return;
  const away_x = Math.abs(game.x - (world.map.lm_x[game.cell] - APRON));
  const away_y = Math.abs(game.y - (world.map.lm_y[game.cell] - APRON));
  if (Math.max(away_x, away_y) > 1) return;
  read_eight(game, world);
}

// Whether he stands on a knoll top: raised ground in the Hills (the walk's test of height, rules/seen.mjs), where Call reads farther.
export function knoll_top(game, world) {
  if (realm_land_kind(world.realm, world.slot) !== LANDK_HILLS) return false;
  const grid = world.lv[game.slot].grid;
  return grid.raised[game.y * grid.width + game.x] !== 0;
}

// On a knoll top the Probe reads the eight places round it.
export function gift_knoll(game, world) {
  if (!knoll_top(game, world)) return;
  read_eight(game, world);
  game_knoll_read(game, game.cell);
}

// Either gift: the Windstep's tile, or a knoll top in the Hills.
export function gift_farther(game, world) {
  gift_windstep(game, world);
  gift_knoll(game, world);
}

// `radius` is the Call's reach in tiles. Sets the message when the round reached next door (a louder note of the day outranks
// it, as the reference's fxMsg does).
export function call_next_door(game, world, radius) {
  const grid = world.lv[game.slot].grid;
  let reached = 0;
  gift_farther(game, world);
  for (let peek = 0; peek < 8; peek++) {
    const cell = realm_cell_by(game.cell, PEEK_DX[peek], PEEK_DY[peek]);   // -1 past the map's edge
    if (cell < 0 || (!at_edge_toward(game, grid, peek) && !game_is_named(game, cell))) continue;
    if (call_into(game, world, cell, peek, radius) === 1) reached = 1;
  }
  if (reached && notes_loudest(game) <= NOTE_PRI_PLAIN) game_set_msg(game, MSG_NEXT_DOOR, 0, 0);
  return reached;
}
