// Unit tests of the run of a trail on to a ford (window-extend.mjs) on a ground made by hand.
// Run: node --test src/land/window-extend.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_extend } from './window-extend.mjs';
import { TV_GRASS, TV_PATH, TV_FORD, TV_WATER } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

const ROW = 70;
const FORD_X = 80;

// A 2 wide trail from the west that the settle step left 5 tiles short of a ford at x = 80 (trail_t has path beside the ford).
function short_trail() {
  const { win } = kit();
  blank(win, 28, 40);
  const cols = win.W;
  for (let x = 50; x <= 74; x++) for (const y of [ROW, ROW + 1]) win.t[y * cols + x] = TV_PATH;
  for (const y of [ROW, ROW + 1]) win.t[y * cols + FORD_X] = TV_FORD;
  win.t[(ROW - 1) * cols + FORD_X] = TV_WATER;   // the stream the ford crosses: water on both sides of it
  win.t[(ROW + 2) * cols + FORD_X] = TV_WATER;
  for (const y of [ROW, ROW + 1]) win.t[y * cols + FORD_X + 1] = TV_WATER;   // and its far side
  win.trail_t.set(win.t);
  for (const y of [ROW, ROW + 1]) win.trail_t[y * cols + FORD_X - 1] = TV_PATH;
  return win;
}

test('a trail that stopped short of a ford runs on, as wide as it is, to the ford', () => {
  const win = short_trail();
  const cols = win.W;
  assert.ok(land_win_extend(win) > 0);
  for (const y of [ROW, ROW + 1]) {
    assert.equal(win.t[y * cols + FORD_X - 2], TV_PATH);
    assert.equal(win.t[y * cols + FORD_X - 1], TV_PATH);
    assert.equal(win.t[y * cols + FORD_X], TV_FORD);
  }
});

test('a ford with water on one side only is drawn as grass', () => {
  const { win } = kit();
  blank(win, 28, 40);
  const cols = win.W;
  for (let y = 66; y < 70; y++) for (let x = 78; x < 83; x++) win.t[y * cols + x] = TV_WATER;
  win.t[ROW * cols + FORD_X] = TV_FORD;
  win.trail_t[ROW * cols + FORD_X - 1] = TV_PATH;
  assert.ok(land_win_extend(win) > 0);
  assert.equal(win.t[ROW * cols + FORD_X], TV_GRASS);
});

test('a land with no ford is left as it is', () => {
  const { win } = kit();
  blank(win, 28, 40);
  assert.equal(land_win_extend(win), 0);
});
