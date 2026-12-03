// Unit tests of a window made whole (window-make.mjs) on the reference's window of three cells of seed 1 (window-fixture.test.mjs). Run:
// node --test src/land/window-make.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_window } from './window-make.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

test('land_window makes the reference windows, and makes no array a call', () => {
  const { C, win } = kit();
  const arrays = Object.keys(win).filter((k) => ArrayBuffer.isView(win[k]));
  const held = arrays.map((k) => win[k]);
  for (const cell of CELLS) {
    land_window(C, cell.X, cell.Y, win);
    assert.equal(mark_diff(win, cell, cell.sums.final ? 'final' : 'streams'), null);
  }
  assert.deepEqual(arrays.map((k) => win[k]), held, 'every array of the record is the one it was made with');
  assert.equal(win.over, 0);
});
