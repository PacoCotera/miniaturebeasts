import { test } from 'node:test';
import assert from 'node:assert/strict';
import { name_timer_new, name_timer_tick } from './name-timer.mjs';
import { MSG_PLACE_NAMED, MSG_LAND_NAMED, MSG_RANGE } from '../data/codes.mjs';

test('the place name runs out 2000 ms after its first frame; another message is not timed', () => {
  const timer = name_timer_new();
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 5000), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 6999), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 7000), 1);
  assert.equal(name_timer_tick(timer, MSG_RANGE, 99999), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 100000), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 100500), 0);
});

test('the line for a new land runs out 4000 ms after its first frame', () => {
  const timer = name_timer_new();
  assert.equal(name_timer_tick(timer, MSG_LAND_NAMED, 5000), 0);
  assert.equal(name_timer_tick(timer, MSG_LAND_NAMED, 8999), 0);
  assert.equal(name_timer_tick(timer, MSG_LAND_NAMED, 9000), 1);
});

test('the place name that follows the land line stands its full 2000 ms from its own first frame', () => {
  const timer = name_timer_new();
  assert.equal(name_timer_tick(timer, MSG_LAND_NAMED, 5000), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 8000), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 9999), 0);
  assert.equal(name_timer_tick(timer, MSG_PLACE_NAMED, 10000), 1);
});
