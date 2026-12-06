import test from 'node:test';
import assert from 'node:assert/strict';
import { noise_hash1, noise_hash2, noise_sub_seed, noise_fade, noise_grad2, noise_fbm, noise_warp_x, noise_warp_y, noise_detail } from './noise-q.mjs';

test('the hash is a 32-bit whole number and moves with every input', () => {
  const a = noise_hash1(5, 7);
  assert.ok(Number.isInteger(a) && a >= 0 && a < 2 ** 32);
  assert.notEqual(a, noise_hash1(6, 7));
  assert.notEqual(a, noise_hash1(5, 8));
  assert.equal(noise_hash2(3, 4, 9), noise_hash1(3 + Math.imul(198491317, 4), 9));
  assert.equal(noise_sub_seed(1, '', 0), noise_hash1(0, 1));
  assert.equal(noise_sub_seed(1, 'a', 2), noise_hash1(97, noise_hash1(2, 1)));
});

test('fade runs from 0 to one in Q16 and is flat at both ends', () => {
  assert.equal(noise_fade(0), 0);
  assert.equal(noise_fade(65536), 65536);
  assert.equal(noise_fade(32768), 32768);
});

test('a call keeps no state: the same answers in any order, negatives included', () => {
  const at = (px, py) => [noise_grad2(px, py, 5, 42), noise_fbm(px, py, 5, 4, 42), noise_warp_x(px, py, 42, 6), noise_warp_y(px, py, 42, 6), noise_detail(px >> 8, py >> 8, 42, 6)];
  const first = at(-12345, 777);
  at(100000, -5000);
  assert.deepEqual(at(-12345, 777), first);
  for (const v of first) assert.ok(Number.isInteger(v) && Math.abs(v) <= 2 * 65536);
});
