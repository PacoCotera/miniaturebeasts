import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_new } from './levels-raster.mjs';
import { raster_cleanup, raster_reclean_near } from './levels-raster-clean.mjs';

const W = 16;
const H = 16;
const RULE = { minFeature: [4, 4], faceRows: 3 };

function empty() {
  return new Uint8Array(W * H);
}

function put(r, x0, y0, w, h, v) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) r[y * W + x] = v;
}

function clean(r, lk) {
  const out = empty();
  raster_cleanup(raster_new(W, H), out, r, W, H, RULE, lk || null);
  return out;
}

test('a lone raised tile is gone; an 11 x 11 hill (100 tiles or more) stays', () => {
  const r = empty();
  put(r, 14, 3, 1, 1, 1);
  put(r, 2, 2, 11, 11, 1);
  const out = clean(r);
  assert.equal(out[3 * W + 14], 0);
  assert.equal(out[6 * W + 6], 1);
  assert.equal(out[2 * W + 2], 1);
  assert.equal(out[12 * W + 12], 1);
});

test('a small hill and a small hollow (under 100 tiles, off the rim) take the level of what rings them', () => {
  const r = empty();
  put(r, 0, 0, W, H, 1);
  put(r, 6, 6, 4, 4, 0);
  const out = clean(r);
  assert.equal(out[7 * W + 7], 1);
});

test('the result is a fixed point: cleaning it again changes nothing', () => {
  const r = empty();
  put(r, 3, 0, 10, 6, 1);
  put(r, 3, 7, 10, 3, 1);
  put(r, 1, 12, 1, 1, 1);
  const once = clean(r);
  assert.deepEqual(clean(once), once);
});

test('the held tiles keep their level, and the input raster is not changed', () => {
  const r = empty();
  put(r, 2, 2, 11, 11, 1);
  const copy = r.slice();
  const lk = empty();
  lk[2 * W + 2] = 1;
  lk[8 * W + 8] = 2;
  const out = clean(r, lk);
  assert.equal(out[2 * W + 2], 1);
  assert.equal(out[8 * W + 8], 0);
  assert.deepEqual(r, copy);
});

test('the cleanup is made again only within 16 tiles of an edited tile', () => {
  const S = raster_new(W, H);
  const r = empty();
  put(r, 14, 3, 1, 1, 1);
  put(r, 2, 2, 11, 11, 1);
  const out = empty();
  raster_reclean_near(S, out, r, r, W, H, RULE, null);
  assert.deepEqual(out, r);
  const snap = r.slice();
  snap[3 * W + 14] = 0;
  raster_reclean_near(S, out, r, snap, W, H, RULE, null);
  assert.deepEqual(out, clean(r));
});
