import test from 'node:test';
import assert from 'node:assert/strict';
import { num_round, num_hypot, num_sin, num_cos, num_sort, num_div, num_shr, num_quot, num_scale, num_isqrt } from './num.mjs';

test('round: halves go up, also below zero, and the sign of zero is kept', () => {
  for (const x of [0.5, 1.5, 2.5, -0.5, -1.5, -2.5, 0.49999999999999994, -0.49999999999999994, 2.4, -2.6, 4503599627370495.5, 1e300]) {
    assert.ok(Object.is(num_round(x), Math.round(x)), String(x));
  }
  assert.ok(Object.is(num_round(-0), -0));
  assert.ok(Object.is(num_round(-0.2), -0));
  assert.ok(Number.isNaN(num_round(NaN)));
});

test('hypot: the compensated sum of V8, one square root', () => {
  for (const [a, b] of [[3, 4], [0, 0], [0, -5], [1e200, 1e200], [1e-200, 3e-200], [0.1, 0.2], [Infinity, NaN], [-7.25, 13.5]]) {
    assert.ok(Object.is(num_hypot(a, b), Math.hypot(a, b)), `${a} ${b}`);
  }
});

test('sin and cos: fdlibm as V8 has it, across every reduction path', () => {
  const xs = [0, -0, 1e-10, 0.3, 0.7853981633974483, 1, 1.5707963267948966, 2, 2.356, 3.141592653589793, 5, 6.283185307179586, 7.9, 100, -3.3, -1234.5, 99999.9, 823000];
  for (const x of xs) {
    assert.ok(Object.is(num_sin(x), Math.sin(x)), `sin ${x}`);
    assert.ok(Object.is(num_cos(x), Math.cos(x)), `cos ${x}`);
  }
  assert.ok(Number.isNaN(num_sin(Infinity)));
  assert.ok(Number.isNaN(num_cos(1e9)));
});

function by_key(a, b, keys) {
  return keys[a] - keys[b];
}

test('sort: stable, in place, through the caller record', () => {
  const keys = new Int32Array([3, 1, 2, 1, 3, 2, 1, 0]);
  const idx = Int32Array.from([0, 1, 2, 3, 4, 5, 6, 7]);
  num_sort(idx, 8, by_key, keys, new Int32Array(8));
  assert.deepEqual(Array.from(idx), [7, 1, 3, 6, 2, 5, 0, 4]);
  const part = Int32Array.from([2, 1, 0, 9]);
  num_sort(part, 3, by_key, new Int32Array([5, 4, 3]), new Int32Array(3));
  assert.deepEqual(Array.from(part), [2, 1, 0, 9]);
});

test('whole helpers of the core', () => {
  assert.equal(num_div(7, 2), 3);
  assert.equal(num_shr(-5, 1), -3);
  assert.equal(num_shr(2 ** 40 + 5, 32), 256);
  assert.equal(num_quot(-7, 2), -3);
  assert.equal(num_quot(7, 2), 3);
  assert.equal(num_scale(1000, 3, 4), 187);
  assert.equal(num_scale(2 ** 40, 2 ** 20, 8), -1);
  assert.equal(num_isqrt(99), 9);
  assert.equal(num_isqrt(100), 10);
  assert.equal(num_isqrt(2 ** 52), 2 ** 26);
});
