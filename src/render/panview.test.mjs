import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pan_offset } from './panview.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, PAN_ONE } from '../data/walk.mjs';

const out = { x: 0, y: 0 };
const GRID = { width: 24, height: 28 };

// The slide of a place 24 x 28 tiles: toward dir, frac of the way, the camera at (cam_x, cam_y), the pawn's centre at (hero_x, hero_y).
function slide(dir, frac, cam_x, cam_y, hero_x, hero_y) {
  pan_offset(out, { dir, frac }, { x: cam_x, y: cam_y }, GRID, { x: hero_x, y: hero_y });
  return [out.x, out.y];
}

test('the slide ends half a view past the place, and stops short of carrying the pawn within 72 px of the far side', () => {
  // the camera at the place's top left, the pawn's centre at (200, 100) of the view
  assert.deepEqual(slide(DIR_UP, PAN_ONE, 0, 0, 200, 100), [0, -266]);   // reach: half the view (266), room: 532 - 72 - 100 = 360
  assert.deepEqual(slide(DIR_UP, PAN_ONE, 0, 0, 200, 400), [0, -60]);    // room: 532 - 72 - 400 = 60
  assert.deepEqual(slide(DIR_LEFT, PAN_ONE, 0, 0, 100, 100), [-225, 0]);   // reach: half the view's width
  assert.deepEqual(slide(DIR_RIGHT, PAN_ONE, 100, 0, 300, 100), [Math.min(24 * 48 - 225 - 100, 300 - 72), 0]);
  assert.deepEqual(slide(DIR_DOWN, PAN_ONE, 0, 700, 200, 200), [0, Math.min(28 * 48 - 266 - 700, 200 - 72)]);
});

test('a place edge already in the near half needs no slide, and a part of the slide is that part of the way, to whole pixels', () => {
  assert.deepEqual(slide(DIR_DOWN, PAN_ONE, 0, 1100, 200, 200), [0, 0]);
  assert.deepEqual(slide(DIR_UP, PAN_ONE >> 1, 0, 0, 200, 100), [0, -133]);
});
