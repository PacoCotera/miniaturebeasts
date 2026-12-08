// His own marks on the map (docs/map.md): up to MARKS_MAX, oldest first, each on a tile of a place, one of four shapes. They stay
// with the land between expeditions and are saved (marks of store/save/record-map.mjs). A ninth takes the place of the oldest, so the
// order is the slot's: slot 0 is the oldest.
import { MARKS_MAX } from '../data/map.mjs';

export function own_marks_new() {
  return {
    count: 0,                                       // writer: own_marks_put
    cell: new Int16Array(MARKS_MAX).fill(-1),   // the realm cell of the mark's place
    tile_x: new Uint8Array(MARKS_MAX),          // the tile of that place
    tile_y: new Uint8Array(MARKS_MAX),
    shape: new Uint8Array(MARKS_MAX),           // data/map.mjs MARK_*
  };
}

// No marks: the list a plan set at home replaces is built again from here with own_marks_put.
export function own_marks_clear(marks) {
  marks.count = 0;
  marks.cell.fill(-1);
  marks.tile_x.fill(0);
  marks.tile_y.fill(0);
  marks.shape.fill(0);
}

// Takes slot `at` out and moves the newer marks one slot towards the oldest.
function own_marks_remove(marks, at) {
  for (let i = at; i + 1 < marks.count; i++) {
    marks.cell[i] = marks.cell[i + 1];
    marks.tile_x[i] = marks.tile_x[i + 1];
    marks.tile_y[i] = marks.tile_y[i + 1];
    marks.shape[i] = marks.shape[i + 1];
  }
  marks.count -= 1;
  marks.cell[marks.count] = -1;
}

// The slot of the mark on tile (x, y) of the place at realm cell `cell`, or -1.
function own_marks_find(marks, cell, x, y) {
  for (let i = 0; i < marks.count; i++) {
    if (marks.cell[i] === cell && marks.tile_x[i] === x && marks.tile_y[i] === y) return i;
  }
  return -1;
}

// A mark of `shape` on tile (x, y) of the place at `cell`, as the newest. A mark already on that tile is taken away first, so the new
// shape replaces it; with all MARKS_MAX standing, the oldest goes. Returns 1 when a mark that stood on another tile went to make room.
export function own_marks_put(marks, cell, x, y, shape) {
  const here = own_marks_find(marks, cell, x, y);
  if (here >= 0) own_marks_remove(marks, here);
  const full = marks.count === MARKS_MAX ? 1 : 0;
  if (full === 1) own_marks_remove(marks, 0);
  marks.cell[marks.count] = cell;
  marks.tile_x[marks.count] = x;
  marks.tile_y[marks.count] = y;
  marks.shape[marks.count] = shape;
  marks.count += 1;
  return full;
}
