import test from 'node:test';
import assert from 'node:assert/strict';
import { MW, MH, ATLAS, RW, RH, NR, BLEND, RAISE_LINE, clamp } from './realm-k.mjs';

test('the realm is 80 x 100 cells of 5 x 5 regions', () => {
  assert.deepEqual([MW, MH, ATLAS, RW, RH, NR, BLEND, RAISE_LINE], [16, 20, 5, 80, 100, 8000, 2, 70]);
});

test('clamp is the reference one: NaN passes through, the bounds are kept', () => {
  assert.equal(clamp(-1, 0, 1), 0);
  assert.equal(clamp(2, 0, 1), 1);
  assert.equal(clamp(0.5, 0, 1), 0.5);
  assert.ok(Number.isNaN(clamp(NaN, 0, 1)));
});
