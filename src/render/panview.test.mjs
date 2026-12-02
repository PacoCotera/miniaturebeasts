import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pan_offset } from './panview.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, PAN_ONE } from '../data/walk.mjs';

const out = { x: 0, y: 0 };

test('the slide ends half a view past the place, and stops short of carrying the pawn within 72 px of the far side', () => {
  // a place 24 x 28 tiles, the camera at its top left, the pawn's centre at (200, 100) of the view
  pan_offset(out, DIR_UP, PAN_ONE, 0, 0, 24, 28, 200, 100);
  assert.deepEqual([out.x, out.y], [0, -266]);   // reach: half the view (266), room: 532 - 72 - 100 = 360
  pan_offset(out, DIR_UP, PAN_ONE, 0, 0, 24, 28, 200, 400);
  assert.deepEqual([out.x, out.y], [0, -60]);    // room: 532 - 72 - 400 = 60
  pan_offset(out, DIR_LEFT, PAN_ONE, 0, 0, 24, 28, 100, 100);
  assert.deepEqual([out.x, out.y], [-225, 0]);   // reach: half the view's width
  pan_offset(out, DIR_RIGHT, PAN_ONE, 100, 0, 24, 28, 300, 100);
  assert.deepEqual([out.x, out.y], [Math.min(24 * 48 - 225 - 100, 300 - 72), 0]);
  pan_offset(out, DIR_DOWN, PAN_ONE, 0, 700, 24, 28, 200, 200);
  assert.deepEqual([out.x, out.y], [0, Math.min(28 * 48 - 266 - 700, 200 - 72)]);
});

test('a place edge already in the near half needs no slide, and a part of the slide is that part of the way, to whole pixels', () => {
  pan_offset(out, DIR_DOWN, PAN_ONE, 0, 1100, 24, 28, 200, 200);
  assert.deepEqual([out.x, out.y], [0, 0]);
  pan_offset(out, DIR_UP, PAN_ONE >> 1, 0, 0, 24, 28, 200, 100);
  assert.deepEqual([out.x, out.y], [0, -133]);
});
