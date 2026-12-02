import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_fix_left } from './levels-raster-left.mjs';
import { raster_viol_box } from './levels-raster-viol.mjs';

const W = 16;
const H = 16;
const RULE = { window: 1, faceRows: 3 };

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

function left(r, lk, noRaise) {
  return raster_fix_left(raster_new(W, H), r, W, H, RULE, lk || null, noRaise || empty());
}

function failing(r) {
  return raster_viol_box(r, W, H, 0, 0, W - 1, H - 1, RULE.faceRows);
}

test('a one-tile hill is flipped: a sliver is made level with what rings it', () => {
  const r = empty();
  put(r, 8, 8, 1, 1, 1);
  assert.ok(left(r) >= 1);
  assert.equal(r[8 * W + 8], 0);
  assert.equal(failing(r), 0);
});

test('a one-tile hollow in raised land is filled', () => {
  const r = empty();
  put(r, 0, 0, W, H, 1);
  put(r, 8, 8, 1, 1, 0);
  assert.ok(left(r) >= 1);
  assert.equal(r[8 * W + 8], 1);
});

test('a diagonal pinch is mended', () => {
  const r = empty();
  put(r, 6, 6, 1, 1, 1);
  put(r, 7, 7, 1, 1, 1);
  assert.ok(left(r) >= 1);
  assert.ok(failing(r) < 4);
});

test('a short foot: the low tiles between a lip and the raised tile too near under it are raised, or that tile lowered', () => {
  const r = empty();
  put(r, 3, 0, 10, 6, 1);
  put(r, 3, 7, 10, 3, 1);
  const before = failing(r);
  assert.ok(left(r) >= 1);
  assert.ok(failing(r) < before);
});

test('a held tile is never flipped, and a tile the rule keeps low is never raised', () => {
  const r = empty();
  put(r, 8, 8, 1, 1, 1);
  const lk = empty();
  lk[8 * W + 8] = 1;
  left(r, lk);
  assert.equal(r[8 * W + 8], 1);
  const q = empty();
  put(q, 0, 0, W, H, 1);
  put(q, 8, 8, 1, 1, 0);
  const keep = new Uint8Array(W * H).fill(1);
  left(q, null, keep);
  assert.equal(q[8 * W + 8], 0);
});

test('a raster with nothing failing is left as it is', () => {
  const r = empty();
  put(r, 0, 0, W, 8, 1);
  const copy = r.slice();
  assert.equal(left(r), 0);
  assert.deepEqual(r, copy);
});
