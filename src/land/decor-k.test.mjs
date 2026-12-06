import test from 'node:test';
import assert from 'node:assert/strict';
import { H, U, mix, in_map, is_open, TERR, K_FIXED, K_HOLLOW, K_STUMP, K_SHRUB, K_PEBBLE, K_LILY, K_SWEEP, FAM_WORDS,
    FAM_N } from './decor-k.mjs';

test('the hash is a whole number below 2^32 and a function of its five arguments', () => {
  const h = H(1, 100, 3, 4, 0);
  assert.ok(Number.isInteger(h) && h >= 0 && h < 4294967296);
  assert.equal(h, H(1, 100, 3, 4, 0));
  assert.notEqual(h, H(2, 100, 3, 4, 0));
  assert.notEqual(h, H(1, 101, 3, 4, 0));
  assert.notEqual(h, H(1, 100, 4, 4, 0));
  assert.notEqual(h, H(1, 100, 3, 5, 0));
  assert.notEqual(h, H(1, 100, 3, 4, 1));
  assert.equal(H(1, 100, 3, 4, undefined), H(1, 100, 3, 4, 0));
});

test('the share is the hash over 2^32', () => {
  for (let x = 0; x < 50; x++) {
    const u = U(5, 700, x, 2 * x, 0);
    assert.ok(u >= 0 && u < 1);
    assert.equal(u, H(5, 700, x, 2 * x, 0) / 4294967296);
  }
  assert.equal(mix(0), 0);
  assert.notEqual(mix(1), mix(2));
});

test('tiles inside the map, and open ground', () => {
  const L = { w: 64, h: 48 };
  assert.ok(in_map(L, 0, 0) && in_map(L, 63, 47));
  assert.ok(!in_map(L, 64, 0) && !in_map(L, 0, 48) && !in_map(L, -1, 5) && !in_map(L, 5, -1));
  assert.ok(is_open(TERR.GRASS) && is_open(TERR.DRY) && is_open(TERR.TURF));
  assert.ok(!is_open(TERR.SAND) && !is_open(TERR.WATER) && !is_open(TERR.CLIFF));
});

test('the fixed kinds sit at their codes and the families are five', () => {
  assert.equal(K_FIXED[K_HOLLOW], 'tree-hollow');
  assert.equal(K_FIXED[K_STUMP], 'stump');
  assert.equal(K_FIXED[K_SHRUB], 'shrub-1');
  assert.equal(K_FIXED[K_SWEEP], 'tall-grass');
  assert.equal(K_FIXED[K_PEBBLE], 'pebbles-a');
  assert.equal(K_FIXED[K_LILY], 'lily-pad');
  assert.equal(new Set(K_FIXED).size, K_FIXED.length);
  assert.equal(FAM_N, 5);
  assert.deepEqual(FAM_WORDS.slice(0, 5), ['trees', 'rocks', 'stumps', 'bushes', 'sweeps']);
});
