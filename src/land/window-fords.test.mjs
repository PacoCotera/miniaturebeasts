// Unit tests of a window's fords across the streams (window-fords.mjs) on a ground made by hand. Run: node --test src/land/window-fords.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_ford_edges, land_win_run_fords } from './window-fords.mjs';
import { TV_FORD, TV_GRASS, TV_SAND, TV_THICKET, TV_CLIFF } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('the ground beside a ford that is sand or thicket becomes grass, a cliff stays', () => {
  const { win } = kit();
  blank(win, 28, 40);
  const k = 50 * win.W + 50;
  win.t[k] = TV_FORD;
  win.t[k - 1] = TV_SAND;
  win.t[k + 1] = TV_THICKET;
  win.t[k + win.W] = TV_CLIFF;
  win.list2[0] = k;
  land_win_ford_edges(win, 1);
  assert.equal(win.t[k - 1], TV_GRASS);
  assert.equal(win.t[k + 1], TV_GRASS);
  assert.equal(win.t[k + win.W], TV_CLIFF);
  assert.equal(win.t[k], TV_FORD);
});

test('a window with no stretch of a stream has no strip', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_run_fords(C, win);
  assert.ok(win.t.every((v) => v === TV_GRASS));
});
