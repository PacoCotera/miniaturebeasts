// Tests of the band's beat flash on the map (render/mapflash.mjs): a 1 px cream outline round the cell for 300 ms, nothing once it is
// older, and nothing for a cell off the window.
// Run: node --test src/render/mapflash.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapflash_draw } from './mapflash.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPFLASH_MS } from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

const CELL = 5 * MAPFILE_CELLS_W + 6;   // column 6, row 5
const WHOLE = { scale: 1, x: 10, y: 0, col: 0, row: 0, cols: MAPFILE_CELLS_W, rows: 20 };
const REACH = { scale: 3, x: 0, y: 0, col: 3, row: 2, cols: 7, rows: 7 };   // column 6, row 5 is its place (3, 3)

function drawn(win, age, cell = CELL) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const layer = { now: 1000, flash_n: 1, flash_cell: Int16Array.of(cell), flash_at: Int32Array.of(1000 - age) };
  mapflash_draw(view, layer, win);
  return view;
}

const at = (view, x, y) => view[y * VIEW_W + x];
const count = (view) => view.reduce((total, pixel) => total + (pixel === COLOUR_CREAM ? 1 : 0), 0);

test('the outline is one pixel wide on the place\'s edge and the inside is left alone', () => {
  const x = WHOLE.x + 6 * MAPFILE_TILES_W;
  const y = 5 * MAPFILE_TILES_H;
  const view = drawn(WHOLE, MAPFLASH_MS - 1);
  assert.equal(at(view, x, y), COLOUR_CREAM);
  assert.equal(at(view, x + MAPFILE_TILES_W - 1, y + MAPFILE_TILES_H - 1), COLOUR_CREAM);
  assert.equal(at(view, x + 1, y + 1), 0);
  assert.equal(at(view, x - 1, y), 0);
  assert.equal(count(view), 2 * (MAPFILE_TILES_W + MAPFILE_TILES_H) - 4);
});

test('the reach window outlines the place at its own size', () => {
  const view = drawn(REACH, 0);
  assert.equal(count(view), 2 * (3 * MAPFILE_TILES_W + 3 * MAPFILE_TILES_H) - 4);
  assert.equal(at(view, 9 * MAPFILE_TILES_W, 9 * MAPFILE_TILES_H), COLOUR_CREAM);
});

test('a flash 300 ms old is gone, and a cell off the window is not drawn', () => {
  assert.equal(count(drawn(WHOLE, MAPFLASH_MS)), 0);
  assert.equal(count(drawn(REACH, 0, 0)), 0);
});
