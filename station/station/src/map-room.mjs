// The Map room's cursor and window, as plain numbers on the realm's places: where the pane looks and where the pad's steps take the cursor.
// A place is a realm cell (row * MAPFILE_CELLS_W + col, as everywhere in the game); the pane shows MAPPANE_COLS x MAPPANE_ROWS of them at
// once, and the cursor is free over the whole land, the window scrolling after it as the Companion's whole-land view does.
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../../../src/data/mapfile.mjs';
import { MARK_SHAPES } from '../../../src/data/map.mjs';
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

// The row ✓ opens on a place (the target first, then the four shapes), as the ids the face says: "target" or, on the place that is the
// target, "clear", then "mark.0" to "mark.3" in the order of the MARK_* codes. `target` is the realm cell of the target, -1 for none.
export function row_items(cell, target) {
  const shapes = Array.from({ length: MARK_SHAPES }, (_, shape) => 'mark.' + shape);
  return [cell === target ? 'clear' : 'target', ...shapes];
}

// The shape of a row item that is a mark, or -1 for the target's.
export function row_shape(item) {
  return item.startsWith('mark.') ? Number(item.slice(5)) : -1;
}

// The mark set at home as station_plan_mark takes it, `shape` in the place at `cell`: on the tile of the mark already in the place, so
// the new shape takes its place, else on the middle of the place. `marks` is his marks as they stand (state/own-marks.mjs).
export function mark_in(marks, cell, shape) {
  for (let i = 0; i < marks.count; i++) {
    if (marks.cell[i] === cell) return { cell, x: marks.tile_x[i], y: marks.tile_y[i], shape };
  }
  return { cell, x: MAPFILE_TILES_W >> 1, y: MAPFILE_TILES_H >> 1, shape };
}
