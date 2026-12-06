// Unit tests of the window's numbers (window-k.mjs). Run: node --test src/land/window-k.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { WIN_W, WIN_H, WIN_N, PORT_HOLD, SAND_MIN, SAND_MAX, LITTER_NONE, SETTLE_ROUNDS } from './window-k.mjs';
import { CW, CH } from './levels-k.mjs';

test('the window is 7 x 9 cells of 24 x 28 tiles', () => {
  assert.equal(WIN_W, 7 * CW);
  assert.equal(WIN_H, 9 * CH);
  assert.equal(WIN_N, WIN_W * WIN_H);
});

test('the numbers are the reference place.mjs ones', () => {
  assert.equal(PORT_HOLD, 3);
  assert.equal(SAND_MIN, 1);
  assert.equal(SAND_MAX, 3);
  assert.equal(LITTER_NONE, 1.5);
  assert.equal(SETTLE_ROUNDS, 60);
});
