// Unit tests of a window's trails (window-trails*.mjs) and settling (window-settle.mjs) on the reference's windows of seed 1
// (window-fixture.test.mjs).
// Run: node --test src/land/window-trails.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from './window-shore.mjs';
import { land_win_raised, land_win_cliff } from './window-raised.mjs';
import { land_win_wayups } from './window-wayups.mjs';
import { land_win_streams } from './window-streams.mjs';
import { land_win_trails } from './window-trails-cell.mjs';
import { land_win_tile } from './window-trails.mjs';
import { land_win_settle_prep, land_win_settle } from './window-settle.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

function to_streams(C, win, cell) {
  land_win_origin(win, cell.X, cell.Y);
  land_win_fields(C, win, cell.X, cell.Y);
  land_win_ground(C, win);
  land_win_bays(win);
  land_win_shore(C, win);
  land_win_wide(C, win);
  land_win_smooth(win);
  land_win_coast(C, win);
  land_win_raised(C, win, cell.X, cell.Y);
  land_win_cliff(win);
  land_win_wayups(C, win, cell.X, cell.Y);
  land_win_streams(C, win, cell.X, cell.Y);
}

test('the trails, their lanes and their tops equal the reference at the mark', () => {
  const { C, win } = kit();
  let n = 0;
  for (const cell of CELLS) {
    if (!cell.sums['trails+gates']) continue;
    to_streams(C, win, cell);
    land_win_trails(C, win, cell.X, cell.Y);
    assert.equal(mark_diff(win, cell, 'trails+gates'), null);
    n++;
  }
  assert.ok(n >= 2);
  assert.equal(win.over, 0);
});

test('the settling of the trails equals the reference at the mark', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    if (!cell.sums.settle) continue;
    to_streams(C, win, cell);
    land_win_trails(C, win, cell.X, cell.Y);
    land_win_settle_prep(C, win, cell.X, cell.Y);
    land_win_settle(win, false);
    assert.equal(mark_diff(win, cell, 'settle'), null);
  }
});

test('a tile outside the window reads as nothing', () => {
  const { win } = kit();
  assert.equal(land_win_tile(win, -1), 0);
  assert.equal(land_win_tile(win, win.t.length), 0);
});
