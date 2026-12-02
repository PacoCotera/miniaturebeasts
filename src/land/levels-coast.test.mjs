import test from 'node:test';
import assert from 'node:assert/strict';
import { land_coast_side, land_inland, land_coast_offset } from './levels-coast.mjs';
import { WTW, WTH, BORDER_X, BORDER_Y, COAST_IN, COAST_OUT, CW, CH, RAISE_OFF } from './levels-k.mjs';

test('the realm is 1920 x 2800 tiles and the border ring is one cell deep', () => {
  assert.deepEqual([WTW, WTH, BORDER_X, BORDER_Y, CW, CH, RAISE_OFF], [1920, 2800, 24, 28, 24, 28, 12]);
});

test('the offsets stay in the band and a stretch differs from the last by 1 or 2 (or 0 where both ways leave the band)', () => {
  for (let side = 0; side < 4; side++) {
    const n = side < 2 ? WTH : WTW;
    for (let a = 0; a < n; a++) {
      const o = land_coast_offset(side, a);
      assert.ok(o >= -COAST_IN && o <= COAST_OUT);
      if (a % 3 === 0 && a > 0) assert.ok(Math.abs(o - land_coast_offset(side, a - 1)) <= 2);
      else if (a > 0) assert.equal(o, land_coast_offset(side, a - 1));
    }
  }
});

test('a position outside the table reads the first or last entry', () => {
  assert.equal(land_coast_offset(0, -5), land_coast_offset(0, 0));
  assert.equal(land_coast_offset(3, 99999), land_coast_offset(3, WTW - 1));
});

test('the side is the nearest border: west, east, north, south', () => {
  const out = new Int32Array(2);
  land_coast_side(BORDER_X + 20, WTH / 2, out);
  assert.equal(out[1], 0);
  land_coast_side(WTW - BORDER_X - 20, WTH / 2, out);
  assert.equal(out[1], 1);
  land_coast_side(WTW / 2, BORDER_Y + 20, out);
  assert.equal(out[1], 2);
  land_coast_side(WTW / 2, WTH - BORDER_Y - 20, out);
  assert.equal(out[1], 3);
});

test('land_coast_side answers its distance and puts it in out', () => {
  const out = new Int32Array(2);
  const m = land_coast_side(BORDER_X + 20, WTH / 2, out);
  assert.equal(m, out[0]);
  assert.equal(m, 20 - land_coast_offset(0, WTH / 2));
});

test('inland is negative in the sea and beyond the realm, and the plain distance far from the line', () => {
  assert.ok(land_inland(0, 0) < 0);
  assert.ok(land_inland(-50, 100) < 0);
  assert.equal(land_inland(WTW / 2, WTH / 2), WTW / 2 - 1 - BORDER_X);
  assert.equal(land_inland(BORDER_X + 60, WTH / 2), 60);
});
