// Unit tests of a window's ground (window-ground.mjs) on the reference's window of three cells of seed 1 (window-fixture.test.mjs). Run:
// node --test src/land/window-ground.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

test('the fields, the recipe ground and the pools and bays equal the reference at their marks', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    land_win_origin(win, cell.X, cell.Y);
    land_win_fields(C, win, cell.X, cell.Y);
    assert.equal(mark_diff(win, cell, 'fields'), null);
    land_win_ground(C, win);
    assert.equal(mark_diff(win, cell, 'ground'), null);
    land_win_bays(win);
    assert.equal(mark_diff(win, cell, 'pools+bays'), null);
  }
});
