import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { simplex_field, simplex_at } from './simplex.mjs';
import { SIMPLEX_GRADIENTS, SIMPLEX_TABLE_SHA256, SIMPLEX_PACKAGE } from './simplex-k.mjs';

test('the gradient table is the package copy its head names', () => {
  assert.equal(SIMPLEX_GRADIENTS.length, 256);
  assert.equal(SIMPLEX_PACKAGE, 'fastnoise-lite 1.1.1');
  assert.equal(createHash('sha256').update(Array.from(SIMPLEX_GRADIENTS).join(',')).digest('hex'), SIMPLEX_TABLE_SHA256);
});

test('a field is a record made from the realm seed and a tag', () => {
  const f = simplex_field(5, 'elev', 1 / 13, 0, 4);
  assert.equal(f.octaves, 4);
  assert.equal(f.gain, 0.5);
  assert.equal(f.lac, 2);
  assert.equal(f.bound, 1 / 1.875);
  assert.equal(simplex_field(5, 'ridge', 0.1, 1, 1).bound, 1);
  assert.notEqual(simplex_field(5, 'elev', 1, 0, 1).seed, simplex_field(6, 'elev', 1, 0, 1).seed);
  assert.ok(Number.isInteger(f.seed) && f.seed === (f.seed | 0));
});

test('a field reads between -1 and 1, the same twice, and a ridged one folds', () => {
  const f = simplex_field(5, 'elev', 1 / 13, 0, 4);
  const r = simplex_field(5, 'elev', 1 / 13, 1, 4);
  let low = 1;
  let high = -1;
  for (let x = 0; x < 60; x++) for (let y = 0; y < 60; y++) {
    const v = simplex_at(f, x, y);
    assert.equal(v, simplex_at(f, x, y));
    low = Math.min(low, v);
    high = Math.max(high, v);
    assert.ok(simplex_at(r, x, y) <= 1);
  }
  assert.ok(low >= -1 && high <= 1 && high - low > 0.5);
});
