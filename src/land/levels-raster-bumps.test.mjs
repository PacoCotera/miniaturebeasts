import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_flatten_bumps, BUMP_MAX, BUMP_ACC } from './levels-raster-bumps.mjs';

const W = 16;
const H = 16;
const RULE = { window: 1, faceRows: 3 };

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

function flatten(r, lk) {
  const S = raster_new(W, H);
  const n = raster_flatten_bumps(S, r, W, H, RULE, lk || null, empty(), 0, 0);
  return { n, over: S.bump_over };
}

test('a one-tile bump on a straight lip is cut', () => {
  const r = empty();
  put(r, 3, 0, 9, 8, 1);
  r[8 * W + 7] = 1;
  const { n, over } = flatten(r);
  assert.equal(n, 1);
  assert.equal(r[8 * W + 7], 0);
  assert.equal(over, 0);
});

test('a one-tile notch in a straight lip is filled', () => {
  const r = empty();
  put(r, 3, 0, 9, 8, 1);
  r[7 * W + 7] = 0;
  const { n } = flatten(r);
  assert.equal(n, 1);
  assert.equal(r[7 * W + 7], 1);
});

test('a bump of up to 4 tiles is cut, one of 5 is left', () => {
  const four = empty();
  put(four, 3, 0, 9, 8, 1);
  put(four, 5, 8, 4, 1, 1);
  assert.equal(flatten(four).n, 1);
  assert.equal(four[8 * W + 6], 0);
  const five = empty();
  put(five, 3, 0, 9, 8, 1);
  put(five, 4, 8, 5, 1, 1);
  assert.equal(flatten(five).n, 0);
  assert.equal(five[8 * W + 6], 1);
});

test('a held tile is never edited', () => {
  const r = empty();
  put(r, 3, 0, 9, 8, 1);
  r[8 * W + 7] = 1;
  const lk = empty();
  lk[8 * W + 7] = 1;
  flatten(r, lk);
  assert.equal(r[8 * W + 7], 1);
});

test('a straight edge has nothing to cut', () => {
  const r = empty();
  put(r, 3, 0, 9, 8, 1);
  const copy = r.slice();
  assert.equal(flatten(r).n, 0);
  assert.deepEqual(r, copy);
});

test('the sizes of the lists', () => {
  assert.equal(BUMP_MAX, 4);
  assert.ok(BUMP_ACC >= 1000);
});
