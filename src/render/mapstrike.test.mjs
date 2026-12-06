// Tests of the strike landing on the map (render/mapstrike.mjs): the cream square 2 px past the place with the white core, the zig-zag
// for the first 200 ms only and only with motion, the reach's line with its white core against the whole land's without, and nothing
// for no strike or a place off the window.
// Run: node --test src/render/mapstrike.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapstrike_draw } from './mapstrike.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPSTRIKE_MS, MAPSTRIKE_BOLT_MS, MAPSTRIKE_WHITE } from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

const CELL = 5 * MAPFILE_CELLS_W + 6;   // column 6, row 5
const WHOLE = { scale: 1, x: 10, y: 0, col: 0, row: 0, cols: MAPFILE_CELLS_W, rows: 20 };
const REACH = { scale: 3, x: 0, y: 0, col: 3, row: 2, cols: 7, rows: 7 };   // column 6, row 5 is its place (3, 3)

function drawn(win, strike_age, motion, cell = CELL) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  mapstrike_draw(view, { strike_cell: cell, strike_age, motion }, win);
  return view;
}

const at = (view, x, y) => view[y * VIEW_W + x];

test('the square: cream 2 px past the place, a white core 4 px in, the place\'s middle white', () => {
  const x = WHOLE.x + 6 * MAPFILE_TILES_W;
  const y = 5 * MAPFILE_TILES_H;
  const view = drawn(WHOLE, MAPSTRIKE_MS - 1, 0);
  assert.equal(at(view, x - 2, y - 2), COLOUR_CREAM);
  assert.equal(at(view, x + MAPFILE_TILES_W + 1, y + MAPFILE_TILES_H + 1), COLOUR_CREAM);
  assert.equal(at(view, x - 3, y), 0);
  assert.equal(at(view, x + 3, y + 3), COLOUR_CREAM);
  assert.equal(at(view, x + 4, y + 4), MAPSTRIKE_WHITE);
  assert.equal(at(view, x + 12, y + 14), MAPSTRIKE_WHITE);
});

test('the zig-zag runs from the top of the land for 200 ms with motion, and not after it or with less motion', () => {
  const x = WHOLE.x + 6 * MAPFILE_TILES_W;
  const column = (view) => {
    let n = 0;
    for (let y = 0; y < 5 * MAPFILE_TILES_H - 2; y++) for (let i = x - 10; i < x + 40; i++) n += at(view, i, y) === COLOUR_CREAM ? 1 : 0;
    return n;
  };
  assert.ok(column(drawn(WHOLE, 0, 1)) > 0, 'the bolt above the place');
  assert.equal(column(drawn(WHOLE, MAPSTRIKE_BOLT_MS, 1)), 0, 'gone at 200 ms');
  assert.equal(column(drawn(WHOLE, 0, 0)), 0, 'no zig-zag with less motion');
});

test('the reach\'s line has a white core line; the whole land\'s has none', () => {
  const white_above = (view, win) => {
    const top = 3 * MAPFILE_TILES_H * win.scale - 2;
    let n = 0;
    for (let y = 0; y < top; y++) for (let x = 0; x < VIEW_W; x++) n += at(view, x, y) === MAPSTRIKE_WHITE ? 1 : 0;
    return n;
  };
  assert.ok(white_above(drawn(REACH, 0, 1), REACH) > 0);
  assert.equal(white_above(drawn(WHOLE, 0, 1), { scale: 1 }), 0);
});

test('no strike, or a place off the window, draws nothing', () => {
  assert.ok(drawn(WHOLE, 0, 1, -1).every((c) => c === 0));
  assert.ok(drawn(REACH, 0, 1, 0).every((c) => c === 0));
});
