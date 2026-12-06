// The level a place makes holds the place's spawn areas as the record has them (store/place.mjs area_*, a kind a number of the species
// table, written by land/place-pack.mjs): rules/spawn.mjs reads them from level.grid, the record itself. Run: node --test src/store/level.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { level_make } from './level.mjs';
import { place_hand, place_hand_area } from './place-hand.test.mjs';

test('a level keeps the place\'s spawn areas as kind numbers, in the record\'s order', () => {
  const place = place_hand(24, 28);
  place_hand_area(place, { x: 3, y: 5, w: 4, h: 3 }, 1);
  place_hand_area(place, { x: 14, y: 2, w: 6, h: 4 }, 2);
  const level = level_make(place, new Uint8Array(32));
  assert.equal(level.grid.area_n, 2);
  assert.deepEqual(Array.from(level.grid.area_kind.subarray(0, 2)), [1, 2]);
  assert.deepEqual(Array.from(level.grid.area_x.subarray(0, 2)), [3, 14]);
  assert.deepEqual(Array.from(level.grid.area_w.subarray(0, 2)), [4, 6]);
});

test('a place with no area keeps none', () => {
  assert.equal(level_make(place_hand(24, 28), new Uint8Array(32)).grid.area_n, 0);
});
