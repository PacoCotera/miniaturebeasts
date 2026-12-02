import test from 'node:test';
import assert from 'node:assert/strict';
import { stable_sort } from './features-sort.mjs';

function by_key(keys, a, b) {
  return keys[a] - keys[b];
}

test('sorts by the compare and keeps equal items in their order', () => {
  const keys = [3, 1, 2, 1, 3, 2, 1];
  const a = Int32Array.from([0, 1, 2, 3, 4, 5, 6]);
  stable_sort(a, 7, new Int32Array(7), keys, by_key);
  assert.deepEqual(Array.from(a), [1, 3, 6, 2, 5, 0, 4]);
});

test('agrees with the stable Array sort on many sizes', () => {
  let seed = 12345;
  for (const n of [0, 1, 2, 3, 7, 8, 9, 33, 100, 257]) {
    const keys = [];
    for (let i = 0; i < n; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      keys.push(seed % 6);
    }
    const want = keys.map((_, i) => i).sort((p, q) => keys[p] - keys[q]);
    const a = Int32Array.from(keys.map((_, i) => i));
    stable_sort(a, n, new Int32Array(n), keys, by_key);
    assert.deepEqual(Array.from(a), want);
  }
});

test('sorts only the first n items', () => {
  const keys = [5, 4, 3, 2, 1, 0];
  const a = Int32Array.from([0, 1, 2, 3, 4, 5]);
  stable_sort(a, 3, new Int32Array(6), keys, by_key);
  assert.deepEqual(Array.from(a), [2, 1, 0, 3, 4, 5]);
});
