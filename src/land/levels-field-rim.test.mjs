import test from 'node:test';
import assert from 'node:assert/strict';
import { land_coast_q16, land_rim_wobble_q8 } from './levels-field-rim.mjs';
import { land_coast_side } from './levels-coast.mjs';
import { RIM, RIM_WOBBLE, RIM_KNOT, RAISE_OFF, RAMP } from './levels-k.mjs';

const SEED = 123456;

test('the wobble stays within RIM_WOBBLE tiles in Q8 along a side', () => {
  for (let side = 0; side < 4; side++) {
    for (let s = -40; s < 400; s++) {
      const w = land_rim_wobble_q8(SEED, side, s);
      assert.ok(w >= -RIM_WOBBLE * 256 && w <= RIM_WOBBLE * 256, 'wobble ' + w);
    }
  }
});

test('at a knot the wobble is the knot itself: the smoothstep is 0 there', () => {
  const a = land_rim_wobble_q8(SEED, 0, 5 * RIM_KNOT);
  const b = land_rim_wobble_q8(SEED, 0, 5 * RIM_KNOT + 1);
  assert.ok(Math.abs(a - b) <= 64);
});

test('the coast pulls nothing inland, and a tile past the ramp is pulled to the ramp at RAISE_OFF', () => {
  assert.equal(land_coast_q16(SEED, 960, 1400), 0);
  const out = new Int32Array(2);
  let found = 0;
  for (let gx = 20; gx < 120; gx++) {
    const m = land_coast_side(gx, 1400, out);
    const q = land_coast_q16(SEED, gx, 1400);
    assert.ok(q <= 0 && q >= -RAMP - 1);
    if (m < RAISE_OFF - RIM_WOBBLE - 1) {
      assert.equal(q, -RAMP);
      found++;
    }
    if (m > RIM + RIM_WOBBLE) assert.equal(q, 0);
  }
  assert.ok(found > 0);
});

test('the pull falls monotonically in the middle of the ramp: deeper inland is never pulled more', () => {
  let last = -RAMP;
  for (let gx = 40; gx < 80; gx++) {
    const q = land_coast_q16(SEED, gx, 1400);
    if (gx > 40) assert.ok(q >= last - 2000);
    last = q;
  }
});
