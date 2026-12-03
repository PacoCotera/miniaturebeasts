import test from 'node:test';
import assert from 'node:assert/strict';
import { raster_cleanup } from './levels-raster-clean.mjs';
import { raster_new } from './levels-raster.mjs';

test('the scratch record holds an array for each pass, sized by the biggest raster', () => {
  const S = raster_new(120, 140);
  assert.equal(S.ra.length, 120 * 140);
  assert.equal(S.gp.length, 121 * 141);
  assert.equal(S.gbl.length, 120 * 140);
  assert.ok(S.bv.length >= 140 * 4);
  assert.equal(S.cur, S.ra);
});

test('a scratch record serves a raster smaller than its biggest', () => {
  const S = raster_new(120, 140);
  const r = new Uint8Array(16 * 16);
  for (let y = 2; y < 13; y++) for (let x = 2; x < 13; x++) r[y * 16 + x] = 1;
  const out = new Uint8Array(16 * 16);
  const exact = new Uint8Array(16 * 16);
  raster_cleanup(S, out, r, 16, 16, { minFeature: [4, 4], faceRows: 3 }, null);
  raster_cleanup(raster_new(16, 16), exact, r, 16, 16, { minFeature: [4, 4], faceRows: 3 }, null);
  assert.deepEqual(out, exact);
});
