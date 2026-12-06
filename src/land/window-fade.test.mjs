// Unit tests of a window's fade (window-fade.mjs) on a ground made by hand. Run: node --test src/land/window-fade.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_settle_prep } from './window-settle.mjs';
import { land_win_fade } from './window-fade.mjs';
import { TV_PATH, TV_GRASS } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

function put_path(win, x, y, w, h) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      win.t[(y + j) * win.W + x + i] = TV_PATH;
      win.lane[(y + j) * win.W + x + i] = 1;
    }
  }
}

test('a path of its own 2 x 2 block stays, a path of one tile goes back to grass', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  put_path(win, 60, 60, 2, 2);
  put_path(win, 90, 90, 1, 1);
  land_win_settle_prep(C, win, 28, 40);
  land_win_fade(win, false);
  assert.equal(win.t[60 * win.W + 60], TV_PATH);
  assert.equal(win.t[61 * win.W + 61], TV_PATH);
  assert.equal(win.t[90 * win.W + 90], TV_GRASS);
});

test('a window of grass is left as it is', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_settle_prep(C, win, 28, 40);
  land_win_fade(win, false);
  assert.ok(win.t.every((v) => v === TV_GRASS));
});
