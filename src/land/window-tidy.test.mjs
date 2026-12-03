// Unit tests of a window's tidy of the streams (window-tidy.mjs) on a ground made by hand. Run: node --test src/land/window-tidy.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_tidy, land_win_blocks_ok } from './window-tidy.mjs';
import { TV_GRASS, TV_WATER, TV_CLIFF } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('a lone tile of a stream\'s water in grass is dried', () => {
  const { win } = kit();
  blank(win, 28, 40);
  const k = 70 * win.W + 70;
  win.t[k] = TV_WATER;
  win.mask[k] = 1;
  land_win_tidy(win);
  assert.equal(win.t[k], TV_GRASS);
});

test('a lone tile of cliff stays, and so does a water of 2 x 2 tiles', () => {
  const { win } = kit();
  blank(win, 28, 40);
  win.t[70 * win.W + 70] = TV_CLIFF;
  for (const d of [0, 1, win.W, win.W + 1]) {
    win.t[50 * win.W + 50 + d] = TV_WATER;
    win.mask[50 * win.W + 50 + d] = 1;
  }
  land_win_tidy(win);
  assert.equal(win.t[70 * win.W + 70], TV_CLIFF);
  assert.equal(win.t[50 * win.W + 50], TV_WATER);
});

test('the blocks round a tile are legal on grass', () => {
  const { win } = kit();
  blank(win, 28, 40);
  assert.equal(land_win_blocks_ok(win, 70 * win.W + 70), true);
});
