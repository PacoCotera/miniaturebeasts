// Unit tests of the path laid on to the mouths of a crossing (window-mouths.mjs) on a ground made by hand.
// Run: node --test src/land/window-mouths.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_mouths, land_win_dry } from './window-mouths.mjs';
import { TV_GRASS, TV_PATH, TV_FORD, TV_WATER } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

// A crossing of two fords wide running down x = 80 and 81 from y = 70 to y = 73, water either side of it and beyond.
function crossing() {
  const { win } = kit();
  blank(win, 28, 40);
  const cols = win.W;
  for (let row = 70; row <= 73; row++) {
    for (const col of [79, 82]) win.t[row * cols + col] = TV_WATER;
    for (const col of [80, 81]) win.t[row * cols + col] = TV_FORD;
  }
  for (const col of [79, 80, 81, 82]) win.t[74 * cols + col] = TV_WATER;
  return win;
}

test('a path that ends within three tiles of a crossing is laid on to it, the width of the crossing', () => {
  const win = crossing();
  const cols = win.W;
  win.t[67 * cols + 81] = TV_PATH;   // one lane only, 3 tiles from the mouth
  assert.ok(land_win_mouths(win) > 0);
  for (const row of [68, 69]) for (const col of [80, 81]) assert.equal(win.t[row * cols + col], TV_PATH, 'x ' + col + ' y ' + row);
  assert.equal(win.t[70 * cols + 80], TV_FORD);
  assert.equal(win.t[69 * cols + 79], TV_GRASS);
});

test('the tiles laid are marked, so that only the picture reads them as path', () => {
  const win = crossing();
  const cols = win.W;
  win.t[67 * cols + 81] = TV_PATH;
  land_win_mouths(win);
  for (const row of [68, 69]) for (const col of [80, 81]) assert.equal(win.mouth[row * cols + col], 1, 'x ' + col + ' y ' + row);
  assert.equal(win.mouth[67 * cols + 81], 0, 'the path that was there is not a mouth tile');
  assert.equal(win.mouth[69 * cols + 79], 0);
});

test('no path is made at a crossing where none comes within three tiles', () => {
  const win = crossing();
  win.t[66 * win.W + 81] = TV_PATH;
  assert.equal(land_win_mouths(win), 0);
  for (let row = 67; row <= 69; row++) for (const col of [80, 81]) assert.equal(win.t[row * win.W + col], TV_GRASS);
});

test('a ford no road crosses is marked dry (drawn as sand); a ford with a path beside it is a crossing', () => {
  const win = crossing();
  const cols = win.W;
  assert.equal(land_win_dry(win), 8);
  for (const col of [80, 81]) assert.equal(win.dry[70 * cols + col], 1);
  win.t[69 * cols + 81] = TV_PATH;
  assert.equal(land_win_dry(win), 0);
  assert.equal(win.dry[70 * cols + 80], 0);
});
