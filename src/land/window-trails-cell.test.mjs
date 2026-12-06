// Unit tests of a window's trails cell by cell (window-trails-cell.mjs) on a ground made by hand. Run: node --test src/land/window-trails-cell.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_trails } from './window-trails-cell.mjs';
import { TV_PATH } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('the trails of the realm are laid over open ground, every path tile in a lane, none beside', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_trails(C, win, 28, 40);
  let paths = 0;
  for (let k = 0; k < win.t.length; k++) {
    if (win.t[k] !== TV_PATH) continue;
    paths++;
    assert.equal(win.lane[k], 1);
  }
  assert.ok(paths > 100, 'trails cross the cells');
  assert.equal(win.over, 0);
});
