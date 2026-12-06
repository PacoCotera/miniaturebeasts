// Unit tests of the run-on of a trail's dead end (window-runon.mjs) on a ground made by hand.
// Run: node --test src/land/window-runon.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_run_on } from './window-runon.mjs';
import { TV_GRASS, TV_PATH, TV_WATER } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

const TIP_X = 70;
const TIP_Y = 70;

// A window of grass with a pond (4 x 20 tiles of water) east of a dead end whose hub is at (70, 70), the arm running east.
function dead_end() {
  const { win } = kit();
  blank(win, 28, 40);
  const cols = win.W;
  for (let y = 60; y < 80; y++) for (let x = 78; x < 82; x++) win.t[y * cols + x] = TV_WATER;
  for (const step of [0, 1, cols, cols + 1]) win.t[TIP_Y * cols + TIP_X + step] = TV_PATH;
  win.tips.n = 1;
  win.tips.x[0] = TIP_X;
  win.tips.y[0] = TIP_Y;
  win.tips.dx[0] = 1;
  win.tips.dy[0] = 0;
  return win;
}

test('a dead end runs on towards the water ahead of it and stops short of it', () => {
  const win = dead_end();
  land_win_run_on(win);
  const cols = win.W;
  assert.equal(win.t[TIP_Y * cols + TIP_X + 4], TV_PATH);
  assert.notEqual(win.t[TIP_Y * cols + 78], TV_PATH);
  for (let y = 60; y < 80; y++) for (let x = 78; x < 82; x++) assert.equal(win.t[y * cols + x], TV_WATER);
});

test('a dead end whose hub is not path is left alone, and so is one with no water ahead', () => {
  const win = dead_end();
  win.t[TIP_Y * win.W + TIP_X] = TV_GRASS;
  land_win_run_on(win);
  assert.equal(win.t[TIP_Y * win.W + TIP_X + 4], TV_GRASS);
  const behind = dead_end();
  behind.tips.dx[0] = -1;
  land_win_run_on(behind);
  assert.equal(behind.t[TIP_Y * behind.W + TIP_X + 4], TV_GRASS);
});
