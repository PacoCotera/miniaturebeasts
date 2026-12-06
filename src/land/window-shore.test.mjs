// Unit tests of a window's shores and coast (window-shore.mjs) on the reference's window of three cells of seed 1
// (window-fixture.test.mjs). Run: node --test src/land/window-shore.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from './window-shore.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

test('the shore, the wide-water shore, the smoothing and the coast equal the reference at their marks', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    land_win_origin(win, cell.X, cell.Y);
    land_win_fields(C, win, cell.X, cell.Y);
    land_win_ground(C, win);
    land_win_bays(win);
    land_win_shore(C, win);
    assert.equal(mark_diff(win, cell, 'shore'), null);
    land_win_wide(C, win);
    assert.equal(mark_diff(win, cell, 'wide-water shore'), null);
    land_win_smooth(win);
    assert.equal(mark_diff(win, cell, 'majority+minFeature'), null);
    land_win_coast(C, win);
    assert.equal(mark_diff(win, cell, 'coast'), null);
  }
});
