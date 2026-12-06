// Unit tests of a window's spurs (window-spurs.mjs) on a ground made by hand. Run: node --test src/land/window-spurs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_spurs } from './window-spurs.mjs';
import { land_win_settle_prep } from './window-settle.mjs';
import { TV_GRASS } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('a window of grass, whose ways up have no path, draws no spur', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_settle_prep(C, win, 28, 40);
  land_win_spurs(C, win, 28, 40);
  assert.ok(win.t.every((v) => v === TV_GRASS));
  assert.equal(win.over, 0);
});
