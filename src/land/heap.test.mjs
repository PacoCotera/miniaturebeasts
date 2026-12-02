import test from 'node:test';
import assert from 'node:assert/strict';
import { heap_new, heap_push, heap_pop, heap_peek_value, heap_clear } from './heap.mjs';

test('pops come out lowest first, equal priorities in the package order', () => {
  const h = heap_new(8);
  for (const [id, v] of [[0, 5], [1, 1], [2, 3], [3, 1], [4, 3], [5, 0.5]]) heap_push(h, id, v);
  assert.equal(heap_peek_value(h), 0.5);
  const out = [];
  while (h.length > 0) out.push(heap_pop(h));
  assert.deepEqual(out, [5, 3, 1, 2, 4, 0]);
  assert.equal(heap_pop(h), -1);
  assert.ok(Number.isNaN(heap_peek_value(h)));
});

test('a push past the size is counted and refused, and clear empties', () => {
  const h = heap_new(2);
  assert.equal(heap_push(h, 1, 2), 1);
  assert.equal(heap_push(h, 2, 1), 1);
  assert.equal(heap_push(h, 3, 0), 0);
  assert.equal(h.refused, 1);
  assert.equal(h.length, 2);
  assert.equal(h.ids.length, 2);
  heap_clear(h);
  assert.equal(h.length, 0);
  assert.equal(heap_push(h, 4, 9), 1);
  assert.equal(heap_pop(h), 4);
});
