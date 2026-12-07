import test from 'node:test';
import assert from 'node:assert/strict';
import { gini_of, rose } from './check-balance.mjs';

test('equal layers have Gini 0, one layer holding everything approaches 1', () => {
  assert.equal(gini_of([10, 10, 10]), 0);
  assert.ok(gini_of([0, 0, 0, 100]) > 0.7);
});

test('a rise in layers or in the Gini figure fails, a fall or equal holds', () => {
  const floor = { layers: 13, gini: 0.62 };
  assert.deepEqual(rose({ layers: 13, gini: 0.62 }, floor), []);
  assert.deepEqual(rose({ layers: 12, gini: 0.5 }, floor), []);
  assert.equal(rose({ layers: 14, gini: 0.62 }, floor).length, 1);
  assert.equal(rose({ layers: 13, gini: 0.63 }, floor).length, 1);
});
