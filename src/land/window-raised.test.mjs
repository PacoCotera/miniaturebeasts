// Unit tests of a window's raised land (window-raised.mjs) on the reference's window of three cells of seed 1 (window-fixture.test.mjs).
// Run: node --test src/land/window-raised.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from './window-shore.mjs';
import { land_win_raised, land_win_cliff } from './window-raised.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

test('the raised land and the cliff equal the reference at their marks', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    land_win_origin(win, cell.X, cell.Y);
    land_win_fields(C, win, cell.X, cell.Y);
    land_win_ground(C, win);
    land_win_bays(win);
    land_win_shore(C, win);
    land_win_wide(C, win);
    land_win_smooth(win);
    land_win_coast(C, win);
    land_win_raised(C, win, cell.X, cell.Y);
    assert.equal(mark_diff(win, cell, 'raised'), null);
    land_win_cliff(win);
    assert.equal(mark_diff(win, cell, 'cliff minFeature'), null);
  }
});
