// Unit tests of the deer path's heap (gaps-heap.mjs). Run: node --test src/land/gaps-heap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_heap_arrays, heap_clear, heap_push, heap_pop } from './gaps-heap.mjs';

function heap(W = 4, H = 4) {
  const K = { W, H };
  land_heap_arrays(K);
  return K;
}

function drain(K) {
  const out = [];
  while (K.nheap > 0) {
    heap_pop(K);
    out.push([K.pop_d, K.pop_t]);
  }
  return out;
}

test('entries come out by distance, then by tile', () => {
  const K = heap();
  for (const [d, t] of [[2.5, 9], [1, 7], [2.5, 3], [1, 2], [0.5, 40], [3, 1]]) heap_push(K, d, t);
  assert.deepEqual(drain(K), [[0.5, 40], [1, 2], [1, 7], [2.5, 3], [2.5, 9], [3, 1]]);
});

test('the order does not depend on the order pushed in', () => {
  const entries = [];
  for (let i = 0; i < 40; i++) entries.push([((i * 7) % 5) + 1.25, (i * 13) % 17]);
  const a = heap();
  const b = heap();
  for (const [d, t] of entries) heap_push(a, d, t);
  for (const [d, t] of entries.slice().reverse()) heap_push(b, d, t);
  assert.deepEqual(drain(a), drain(b));
});

test('the heap is cleared by heap_clear and holds 5 entries a tile of the window', () => {
  const K = heap(2, 2);
  assert.equal(K.hd.length, 20);
  heap_push(K, 1, 1);
  heap_clear(K);
  assert.equal(K.nheap, 0);
});

test('a push with no room is refused and counted', () => {
  const K = heap(1, 1);
  for (let i = 0; i < 7; i++) heap_push(K, i, i);
  assert.equal(K.nheap, 5);
  assert.equal(K.heap_over, 2);
  assert.deepEqual(drain(K).map((e) => e[1]), [0, 1, 2, 3, 4]);
});
