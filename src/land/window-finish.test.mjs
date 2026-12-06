// Unit tests of a window's last touches (window-finish.mjs) on a ground made by hand. Run: node --test src/land/window-finish.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_lips, land_win_wander } from './window-finish.mjs';
import { TV_PATH, TV_GRASS, TV_CLIFF } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('a cliff tile beside a trail top and beside path is a lip, one beside no path is not', () => {
  const { win } = kit();
  blank(win, 28, 40);
  const at = (x, y) => y * win.W + x;
  win.t[at(50, 50)] = TV_CLIFF;
  win.pathtop[at(50, 50)] = 1;
  win.t[at(51, 50)] = TV_CLIFF;
  win.t[at(51, 51)] = TV_PATH;
  win.t[at(50, 49)] = TV_CLIFF;
  land_win_lips(win);
  assert.equal(win.pathtop[at(51, 50)], 1);
  assert.equal(win.pathtop[at(50, 49)], 0);
});

test('the wander leaves a window of one terrain as it is', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_wander(C, win);
  assert.ok(win.t.every((v) => v === TV_GRASS));
});
