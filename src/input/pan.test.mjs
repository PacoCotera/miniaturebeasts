import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pan_new, pan_arm, pan_frac, pan_release, pan_tick, pan_active } from './pan.mjs';
import { PAN_ONE } from '../data/walk.mjs';

test('the slide waits 300 ms, goes out in 250 ms, holds, and eases back in 250 ms when let go', () => {
  const pan = pan_new();
  pan_arm(pan, 0, 5, 1000);
  pan_tick(pan, 1200, 1, 1);
  assert.equal(pan_frac(pan, 1200), 0);
  pan_tick(pan, 1300, 1, 1);
  assert.equal(pan.live, 1);
  assert.equal(pan_frac(pan, 1300), 0);
  assert.equal(pan_frac(pan, 1425), PAN_ONE - (PAN_ONE >> 2));   // halfway in time is three quarters out (1 - 0.5 * 0.5)
  assert.equal(pan_frac(pan, 1550), PAN_ONE);
  assert.equal(pan_frac(pan, 5000), PAN_ONE);
  pan_tick(pan, 5000, 0, 1);
  assert.equal(pan.rel, 1);
  assert.equal(pan_frac(pan, 5000), PAN_ONE);
  assert.equal(pan_frac(pan, 5125), PAN_ONE >> 2);
  pan_tick(pan, 5250, 0, 1);
  assert.equal(pan_active(pan), 0);
});

test('an arrow let go before the wait is over ends it with no slide; leaving the place ends it at once', () => {
  const pan = pan_new();
  pan_arm(pan, 2, 5, 0);
  pan_tick(pan, 100, 0, 1);
  assert.equal(pan_active(pan), 0);
  pan_arm(pan, 2, 5, 0);
  pan_tick(pan, 400, 1, 1);
  pan_tick(pan, 500, 1, 0);
  assert.equal(pan_active(pan), 0);
});

test('let go in the middle of the slide out it eases back from where it was', () => {
  const pan = pan_new();
  pan_arm(pan, 3, 5, 0);
  pan_tick(pan, 300, 1, 1);
  const out = pan_frac(pan, 425);
  pan_release(pan, 425);
  assert.equal(pan_frac(pan, 425), out);
  assert.equal(pan_frac(pan, 675), 0);
});
