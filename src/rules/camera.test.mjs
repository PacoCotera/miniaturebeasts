import test from 'node:test';
import assert from 'node:assert/strict';
import { camera_first_shows, camera_new, camera_follow, camera_shown_has } from './camera.mjs';
import { TILE } from '../data/walk.mjs';

const key = (x, y) => y * 26 + x;

test('the first look from the right edge shows only about nine tiles across, not twelve', () => {
  const pic_w = 26 * TILE;
  const pic_h = 30 * TILE;
  const hero = key(11, 26);
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(11, 26)), 1, 'his own tile');
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(12, 25)), 1, 'next to him');
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(0, 26)), 0, 'eleven tiles away across');
});

test("the page's own camera answers what the picture shows: a tile in the walk view's window can lie outside it", () => {
  const cam = camera_new();
  camera_follow(cam, 26 * TILE, 30 * TILE, 12, 27);
  const near = { cam, x: 11, y: 26 };
  assert.equal(camera_shown_has(near, 11, 26), 1, 'his own tile');
  assert.equal(camera_shown_has(near, 0, 26), 0, 'eleven tiles across: in the walk view window, not in the picture');
});
