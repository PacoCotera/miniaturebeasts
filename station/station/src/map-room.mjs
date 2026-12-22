// The Map room's cursor and window, as plain numbers on the realm's places: where the pane looks and where the pad's steps take the cursor.
// A place is a realm cell (row * MAPFILE_CELLS_W + col, as everywhere in the game); the pane shows MAPPANE_COLS x MAPPANE_ROWS of them at
// once, and the cursor is free over the whole land, the window scrolling after it as the Companion's whole-land view does.
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from '../../../src/data/mapfile.mjs';
import { MAPPANE_COLS, MAPPANE_ROWS } from '../../../src/render/mappane.mjs';

const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// The first place of the window that has `cell` in the middle of it, held inside the land; with no cell (-1) the land's middle.
export function window_around(cell) {
  const col = cell < 0 ? MAPFILE_CELLS_W >> 1 : cell % MAPFILE_CELLS_W;
  const row = cell < 0 ? MAPFILE_CELLS_H >> 1 : (cell / MAPFILE_CELLS_W) | 0;
  return {
    col: clamp(col - (MAPPANE_COLS >> 1), 0, MAPFILE_CELLS_W - MAPPANE_COLS),
    row: clamp(row - (MAPPANE_ROWS >> 1), 0, MAPFILE_CELLS_H - MAPPANE_ROWS),
  };
}

// The window moved the fewest places that keep `cell` in it.
export function window_follow(window, cell) {
  const col = cell % MAPFILE_CELLS_W;
  const row = (cell / MAPFILE_CELLS_W) | 0;
  return {
    col: clamp(window.col, col - MAPPANE_COLS + 1, col),
    row: clamp(window.row, row - MAPPANE_ROWS + 1, row),
  };
}

// Whether `cell` is a place the window shows.
export function in_window(window, cell) {
  const col = cell % MAPFILE_CELLS_W - window.col;
  const row = ((cell / MAPFILE_CELLS_W) | 0) - window.row;
  return col >= 0 && col < MAPPANE_COLS && row >= 0 && row < MAPPANE_ROWS;
}

// The place one press of the pad (`way`: up, down, left or right) takes the cursor to: the same place at the edge of the land.
export function cursor_step(cell, way) {
  const col = clamp(cell % MAPFILE_CELLS_W + STEP[way][0], 0, MAPFILE_CELLS_W - 1);
  const row = clamp(((cell / MAPFILE_CELLS_W) | 0) + STEP[way][1], 0, MAPFILE_CELLS_H - 1);
  return row * MAPFILE_CELLS_W + col;
}

// The cell in the middle of the window: where the cursor first appears.
export function window_middle(window) {
  return (window.row + (MAPPANE_ROWS >> 1)) * MAPFILE_CELLS_W + window.col + (MAPPANE_COLS >> 1);
}
