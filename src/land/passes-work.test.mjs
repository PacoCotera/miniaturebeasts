// Unit tests of the passes' work record and helpers. Run: node --test src/land/passes-work.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { NVAL, land_work_make, clampi, at, on_rim, count_add } from './passes-work.mjs';

test('the work record is sized for the window', () => {
  const w = land_work_make(12, 9);
  assert.equal(w.src.length, 108);
  assert.equal(w.q.length, 108);
  assert.equal(w.cnt.length, NVAL);
  assert.equal(w.w, 12);
  assert.equal(w.h, 9);
});

test('at clamps to the window; clampi and on_rim', () => {
  const g = Uint8Array.from([1, 2, 3, 4, 5, 6]);   // 3 x 2
  assert.equal(at(g, 3, 2, -4, -4), 1);
  assert.equal(at(g, 3, 2, 9, 9), 6);
  assert.equal(at(g, 3, 2, 1, 1), 5);
  assert.equal(clampi(5, 0, 3), 3);
  assert.ok(on_rim(0, 1, 3, 2));
  assert.ok(!on_rim(1, 1, 5, 5));
});

test('count_add loses a value of 16 or more, as the reference does', () => {
  const cnt = new Int16Array(NVAL);
  count_add(cnt, 15);
  count_add(cnt, 20);
  assert.equal(cnt[15], 1);
  assert.equal(cnt.reduce((a, b) => a + b, 0), 1);
});
