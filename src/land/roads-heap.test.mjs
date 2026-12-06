import test from 'node:test';
import assert from 'node:assert/strict';
import { rheap_new, rheap_push, rheap_pop, rheap_clear } from './roads-heap.mjs';

test('entries come out by priority, equal priorities by the lower id', () => {
  const h = rheap_new(16);
  for (const [p, v] of [[5, 9], [3, 7], [5, 2], [3, 4], [1, 8], [5, 5]]) rheap_push(h, p, v);
  const out = [];
  while (h.n > 0) {
    const v = rheap_pop(h);
    out.push([h.top, v]);
  }
  assert.deepEqual(out, [[1, 8], [3, 4], [3, 7], [5, 2], [5, 5], [5, 9]]);
});

test('a push past the size is counted and dropped', () => {
  const h = rheap_new(2);
  rheap_push(h, 1, 1);
  rheap_push(h, 2, 2);
  rheap_push(h, 3, 3);
  assert.equal(h.n, 2);
  assert.equal(h.refused, 1);
  rheap_clear(h);
  assert.equal(h.n, 0);
});

test('a heap of many entries pops them in order', () => {
  const h = rheap_new(200);
  for (let i = 0; i < 200; i++) rheap_push(h, (i * 37) % 50, i);
  let last = -1;
  while (h.n > 0) {
    rheap_pop(h);
    assert.ok(h.top >= last);
    last = h.top;
  }
});
