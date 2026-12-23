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

// A 10 x 9 place: raised land on rows 0 and 1, rock on rows 2 to 4 but for the columns in `open`.
function wall_place(open) {
  const place = place_hand(10, 9);
  for (let x = 0; x < 10; x++) place.raised[1 * 10 + x] = 1;
  for (let x = 0; x < 10; x++) for (let y = 2; y <= 4; y++) if (!open.includes(x)) place.steep[y * 10 + x] = 1;
  return place;
}

test('a level finds an open way up: two columns through the three rock rows, rock on both sides, raised land over them; no other shape', () => {
  const level = level_make(wall_place([4, 5]), new Uint8Array(32));
  assert.equal(level.gap_n, 1);
  assert.deepEqual([level.gap_x[0], level.gap_y[0]], [4, 1]);
  for (const open of [[], [4], [4, 5, 6], [0, 1]]) assert.equal(level_make(wall_place(open), new Uint8Array(32)).gap_n, 0, open.join());
});
