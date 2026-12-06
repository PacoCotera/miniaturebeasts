import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_viol_at, raster_viol_box, raster_rd0, raster_no_block } from './levels-raster-viol.mjs';

const W = 16;
const H = 16;
const FACE = 3;

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

test('a tile on a straight edge fails nothing', () => {
  const r = empty();
  put(r, 0, 0, W, 9, 1);
  assert.equal(raster_viol_at(r, W, H, 8, 8, FACE), 0);
  assert.equal(raster_viol_at(r, W, H, 8, 4, FACE), 0);
});

test('a one-tile hill fails the block check and the lone face check', () => {
  const r = empty();
  put(r, 8, 8, 1, 1, 1);
  assert.equal(raster_viol_at(r, W, H, 8, 8, FACE), 2);
});

test('a one-tile hollow fails the block check', () => {
  const r = empty();
  put(r, 0, 0, W, H, 1);
  put(r, 8, 8, 1, 1, 0);
  assert.equal(raster_viol_at(r, W, H, 8, 8, FACE), 1);
});

test('a diagonal pinch is counted', () => {
  const r = empty();
  put(r, 6, 6, 1, 1, 1);
  put(r, 7, 7, 1, 1, 1);
  assert.equal(raster_viol_at(r, W, H, 6, 6, FACE), 2);
  assert.equal(raster_viol_at(r, W, H, 7, 6, FACE), 0);
});

test('a lone one-tile face fails its check, and a raised tile too near below a lip fails the foot check', () => {
  const r = empty();
  put(r, 6, 0, 1, 5, 1);
  assert.ok(raster_viol_at(r, W, H, 6, 4, FACE) >= 1);
  const f = empty();
  put(f, 3, 0, 10, 6, 1);
  put(f, 3, 7, 10, 3, 1);
  assert.ok(raster_viol_at(f, W, H, 8, 5, FACE) >= 1);
});

test('at the raster\'s edge the outside counts as low', () => {
  const r = empty();
  put(r, 0, 0, W, H, 1);
  assert.equal(raster_viol_at(r, W, H, 0, 5, FACE), 0);
  assert.equal(raster_rd0(r, W, H, -1, 5), 0);
  assert.equal(raster_rd0(r, W, H, 5, 16), 0);
  assert.equal(raster_rd0(r, W, H, 5, 5), 1);
  const s = empty();
  put(s, 1, 1, 1, 1, 1);
  assert.ok(raster_viol_at(s, W, H, 1, 1, FACE) >= 1);
});

test('the box sums the checks of its tiles, the box grown by what an edit can change', () => {
  const r = empty();
  put(r, 8, 8, 1, 1, 1);
  let sum = 0;
  for (let y = 8 - 5; y <= 8 + 3; y++) for (let x = 8 - 3; x <= 8 + 3; x++) sum += raster_viol_at(r, W, H, x, y, FACE);
  assert.equal(raster_viol_box(r, W, H, 8, 8, 8, 8, FACE), sum);
  assert.equal(raster_viol_box(empty(), W, H, 8, 8, 8, 8, FACE), 0);
});

test('a tile has a block when three tiles of its level meet it in a 2 x 2', () => {
  const r = empty();
  put(r, 4, 4, 2, 2, 1);
  assert.equal(raster_no_block(r, W, 4 * W + 4, 1), 0);
  assert.equal(raster_no_block(r, W, 8 * W + 8, 1), 1);
  assert.equal(raster_no_block(r, W, 8 * W + 8, 0), 0);
});
