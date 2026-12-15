import test from 'node:test';
import assert from 'node:assert/strict';
import { camera_first_shows } from './camera.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import { TILE } from '../data/walk.mjs';

const key = (x, y) => y * TILE_KEY + x;

test('the first look from the right edge shows only about nine tiles across, not twelve', () => {
  const pic_w = 26 * TILE;
  const pic_h = 30 * TILE;
  const hero = key(11, 26);
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(11, 26)), 1, 'his own tile');
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(12, 25)), 1, 'next to him');
  assert.equal(camera_first_shows(pic_w, pic_h, hero, key(0, 26)), 0, 'eleven tiles away across');
});
