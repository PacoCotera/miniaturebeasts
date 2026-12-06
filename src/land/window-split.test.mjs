// Unit tests of a window's split fords (window-split.mjs) on a ground made by hand. Run: node --test src/land/window-split.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_split_fords } from './window-split.mjs';
import { TV_GRASS, TV_WATER, TV_FORD } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { HX, HY } from './gates-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('a middle cell of one part has no ford', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_split_fords(C, win);
  assert.ok(win.t.every((v) => v === TV_GRASS));
});

test('a stream that splits the middle cell in two parts is crossed by a ford', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  const x0 = HX * CW;
  const y0 = HY * CH;
  for (let y = y0; y < y0 + CH; y++) {
    for (let x = x0 + 10; x < x0 + 12; x++) {
      win.t[y * win.W + x] = TV_WATER;
      win.mask[y * win.W + x] = 1;
    }
  }
  land_win_split_fords(C, win);
  let fords = 0;
  for (let k = 0; k < win.t.length; k++) if (win.t[k] === TV_FORD) fords++;
  assert.ok(fords >= 2, 'the ford crosses the stream');
});
