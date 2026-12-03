// The numbers of a cell's terrain (reference gen7/place.mjs lines 1093-1111: cellTerrain), copied at f901589. The cache's slots are
// ctx-k.mjs's CELL_SLOTS.
import { CW, CH } from './levels-k.mjs';

export const CELL_W = CW + 2;          // a cell and one tile of apron: 26 x 30 tiles
export const CELL_H = CH + 2;
export const LAND_M = 6;               // tiles of raised or low land a place carries beyond its own window for the cliff rules
export const LAND_W = CELL_W + 2 * LAND_M;
export const LAND_H = CELL_H + 2 * LAND_M;

// The lists of a cell: the ways up, the falls and the earth banks that touch it. The most a cell holds is far below the window's own caps
// (WAYUP_CAP and the others of window-k.mjs); a cell that would hold more counts the refusal in C.cell_over.
export const CELL_LIST_CAP = 16;

// The slot of a cell: its place along a row and a step of CELL_ROW_STEP a row, so the cells of three rows side by side (3 x 18 cells of a
// place and its neighbours) fall in 54 different slots of the 128.
export const CELL_ROW_STEP = 37;
