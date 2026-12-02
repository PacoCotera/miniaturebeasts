import test from 'node:test';
import assert from 'node:assert/strict';
import { cache_new, cache_get, cache_put, cache_has, cache_peek, MISS } from './decor-cache.mjs';

test('a tile is a miss until it is put, then answers its value', () => {
  const c = cache_new(6, false);
  assert.equal(cache_get(c, 3, 4), MISS);
  cache_put(c, 3, 4, 7);
  assert.equal(cache_get(c, 3, 4), 7);
  assert.equal(cache_get(c, 4, 3), MISS);
  cache_put(c, 3, 4, 0);
  assert.equal(cache_get(c, 3, 4), 0);
  assert.equal(cache_get(c, -5, -9), MISS);
});

test('a full cache gives a slot to the last tile and never answers another tile\'s value', () => {
  const c = cache_new(4, false);
  for (let i = 0; i < 200; i++) cache_put(c, i, 2 * i, i);
  assert.equal(cache_get(c, 199, 398), 199);
  let kept = 0;
  for (let i = 0; i < 200; i++) {
    const v = cache_get(c, i, 2 * i);
    if (v !== MISS) {
      assert.equal(v, i);
      kept++;
    }
  }
  assert.ok(kept >= 1 && kept <= 16);
});

test('a double cache keeps doubles and says whether it holds a tile', () => {
  const c = cache_new(5, true);
  assert.ok(!cache_has(c, 1, 1));
  cache_put(c, 1, 1, -0.125);
  assert.ok(cache_has(c, 1, 1));
  assert.equal(cache_peek(c, 1, 1), -0.125);
  assert.ok(!cache_has(c, 2, 1));
});
