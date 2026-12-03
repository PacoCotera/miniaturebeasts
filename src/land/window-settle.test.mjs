// Unit tests of a window's settling and its lanes (window-settle.mjs) on a ground made by hand. Run: node --test src/land/window-settle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_settle_prep, land_win_settle, land_win_off_lane } from './window-settle.mjs';
import { TV_PATH, TV_GRASS, TV_WATER, TV_CLIFF } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('path outside every lane goes back to grass', () => {
  const { win } = kit();
  blank(win, 28, 40);
  win.t[70 * win.W + 70] = TV_PATH;
  win.t[80 * win.W + 80] = TV_PATH;
  win.lane[80 * win.W + 80] = 1;
  land_win_off_lane(win);
  assert.equal(win.t[70 * win.W + 70], TV_GRASS);
  assert.equal(win.t[80 * win.W + 80], TV_PATH);
});

test('a grass tile with path on three sides joins the lane', () => {
  const { win } = kit();
  blank(win, 28, 40);
  const k = 70 * win.W + 70;
  for (const d of [1, -1, win.W]) {
    win.t[k + d] = TV_PATH;
    win.lane[k + d] = 1;
  }
  land_win_off_lane(win);
  assert.equal(win.lane[k], 1);
  assert.equal(win.t[k], TV_GRASS);
});

test('the one-row gully under a cliff is filled and the settling of a window of grass changes nothing', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_settle_prep(C, win, 28, 40);
  land_win_settle(win, false);
  assert.ok(win.t.every((v) => v === TV_GRASS));
  for (const y of [60, 62]) for (let x = 60; x < 70; x++) win.t[y * win.W + x] = TV_CLIFF;
  land_win_settle(win, false);
  assert.equal(win.t[61 * win.W + 64], TV_CLIFF);
});

test('water and grass are a pair that no settling touches', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  for (let y = 60; y < 66; y++) for (let x = 60; x < 66; x++) win.t[y * win.W + x] = TV_WATER;
  land_win_settle_prep(C, win, 28, 40);
  land_win_settle(win, false);
  assert.equal(win.t[62 * win.W + 62], TV_WATER);
});
