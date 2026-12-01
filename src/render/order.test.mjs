import { test } from 'node:test';
import assert from 'node:assert/strict';
import { order_sort } from './order.mjs';

function sorted(key, later_first) {
  const order = Int32Array.from({ length: key.length }, (_, i) => i);
  order_sort(order, key.length, key, later_first);
  return Array.from(order);
}

test('order_sort puts the smallest key first and equal keys in index order', () => {
  assert.deepEqual(sorted([5, 1, 5, 3, 1], 0), [1, 4, 3, 0, 2]);
});

test('order_sort with later_first puts equal keys in the reverse of index order', () => {
  assert.deepEqual(sorted([5, 1, 5, 3, 1], 1), [4, 1, 3, 2, 0]);
});

test('order_sort agrees with the comparator sort it replaced', () => {
  let seed = 12345;
  const key = [];
  for (let i = 0; i < 200; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; key.push(seed % 17); }
  const idx = key.map((v, i) => i);
  assert.deepEqual(sorted(key, 0), idx.slice().sort((a, b) => key[a] - key[b] || a - b));
  assert.deepEqual(sorted(key, 1), idx.slice().sort((a, b) => key[a] - key[b] || b - a));
});
