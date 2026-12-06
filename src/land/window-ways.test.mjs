// Unit tests of a window's fade, gates, gap rounds, spurs, fords, tidy and last touches (window-fade, -ways, -spurs, -fords, -split, -tidy and -finish) on the
// reference's windows of seed 1 (window-fixture.test.mjs). Run: node --test src/land/window-ways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_fields, land_win_ground, land_win_bays } from './window-ground.mjs';
import { land_win_shore, land_win_wide, land_win_smooth, land_win_coast } from './window-shore.mjs';
import { land_win_raised, land_win_cliff } from './window-raised.mjs';
import { land_win_wayups } from './window-wayups.mjs';
import { land_win_streams } from './window-streams.mjs';
import { land_win_trails } from './window-trails-cell.mjs';
import { land_win_settle_prep, land_win_settle, land_win_off_lane } from './window-settle.mjs';
import { land_win_fade } from './window-fade.mjs';
import { land_win_gates, land_win_gap_rounds } from './window-ways.mjs';
import { land_win_spurs } from './window-spurs.mjs';
import { land_win_run_fords } from './window-fords.mjs';
import { land_win_split_fords } from './window-split.mjs';
import { land_win_tidy } from './window-tidy.mjs';
import { land_win_lips, land_win_wander } from './window-finish.mjs';
import { CELLS, kit, mark_diff } from './window-fixture.test.mjs';

function to_settle(C, win, cell) {
  const { X, Y } = cell;
  land_win_origin(win, X, Y);
  land_win_fields(C, win, X, Y);
  land_win_ground(C, win);
  land_win_bays(win);
  land_win_shore(C, win);
  land_win_wide(C, win);
  land_win_smooth(win);
  land_win_coast(C, win);
  land_win_raised(C, win, X, Y);
  land_win_cliff(win);
  land_win_wayups(C, win, X, Y);
  land_win_streams(C, win, X, Y);
  land_win_trails(C, win, X, Y);
  land_win_settle_prep(C, win, X, Y);
  land_win_settle(win, false);
}

test('the fade, the gates, the gap rounds and the spurs equal the reference at their marks', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    if (!cell.sums.fade) continue;
    to_settle(C, win, cell);
    land_win_off_lane(win);
    land_win_fade(win, false);
    assert.equal(mark_diff(win, cell, 'fade'), null);
    land_win_gates(C, win, cell.X, cell.Y);
    assert.equal(mark_diff(win, cell, 'gates'), null);
    land_win_gap_rounds(C, win);
    assert.equal(mark_diff(win, cell, 'gap rounds'), null);
    land_win_spurs(C, win, cell.X, cell.Y);
    assert.equal(mark_diff(win, cell, 'spurs'), null);
  }
  assert.equal(win.over, 0);
});

test('the fords and the tidy equal the reference at the mark, the last touches at the end', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    if (!cell.sums.final) continue;
    to_settle(C, win, cell);
    land_win_off_lane(win);
    land_win_fade(win, false);
    land_win_gates(C, win, cell.X, cell.Y);
    land_win_gap_rounds(C, win);
    land_win_spurs(C, win, cell.X, cell.Y);
    land_win_run_fords(C, win);
    land_win_split_fords(C, win);
    land_win_tidy(win);
    assert.equal(mark_diff(win, cell, 'gaps+spurs'), null);
    land_win_lips(win);
    land_win_wander(C, win);
    assert.equal(win.t.length, win.W * win.H);
  }
});
