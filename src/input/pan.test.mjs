import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pan_new, pan_arm, pan_frac, pan_release, pan_tick, pan_active } from './pan.mjs';
import { PAN_ONE } from '../data/walk.mjs';

test('the slide waits 300 ms, goes out in 250 ms, holds, and eases back in 250 ms when let go', () => {
  const p = pan_new();
  pan_arm(p, 0, 5, 1000);
  pan_tick(p, 1200, 1, 1);
  assert.equal(pan_frac(p, 1200), 0);
  pan_tick(p, 1300, 1, 1);
  assert.equal(p.live, 1);
  assert.equal(pan_frac(p, 1300), 0);
  assert.equal(pan_frac(p, 1425), PAN_ONE - (PAN_ONE >> 2));   // halfway in time is three quarters out (1 - 0.5 * 0.5)
  assert.equal(pan_frac(p, 1550), PAN_ONE);
  assert.equal(pan_frac(p, 5000), PAN_ONE);
  pan_tick(p, 5000, 0, 1);
  assert.equal(p.rel, 1);
  assert.equal(pan_frac(p, 5000), PAN_ONE);
  assert.equal(pan_frac(p, 5125), PAN_ONE >> 2);
  pan_tick(p, 5250, 0, 1);
  assert.equal(pan_active(p), 0);
});

test('an arrow let go before the wait is over ends it with no slide; leaving the place ends it at once', () => {
  const p = pan_new();
  pan_arm(p, 2, 5, 0);
  pan_tick(p, 100, 0, 1);
  assert.equal(pan_active(p), 0);
  pan_arm(p, 2, 5, 0);
  pan_tick(p, 400, 1, 1);
  pan_tick(p, 500, 1, 0);
  assert.equal(pan_active(p), 0);
});

test('let go in the middle of the slide out it eases back from where it was', () => {
  const p = pan_new();
  pan_arm(p, 3, 5, 0);
  pan_tick(p, 300, 1, 1);
  const out = pan_frac(p, 425);
  pan_release(p, 425);
  assert.equal(pan_frac(p, 425), out);
  assert.equal(pan_frac(p, 675), 0);
});
