import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './levels-raster.mjs';

test('the scratch record holds an array for each pass, sized by the biggest raster', () => {
  const S = R.raster_new(120, 140);
  assert.equal(S.ra.length, 120 * 140);
  assert.equal(S.gp.length, 121 * 141);
  assert.equal(S.gbl.length, 120 * 140);
  assert.ok(S.bv.length >= 140 * 4);
  assert.equal(S.cur, S.ra);
});

test('every tool of the raster passes is exported', () => {
  const names = ['raster_elem', 'raster_open_close', 'raster_open_close_near', 'bits_pack', 'bits_unpack', 'bits_repad', 'bits_stage', 'raster_lean_at', 'raster_fix_patterns',
    'raster_drop_small', 'raster_relock', 'raster_has_lip', 'raster_foot_room', 'raster_cleanup', 'raster_reclean_near', 'raster_viol_at', 'raster_viol_box', 'raster_blocked_at',
    'raster_blocked_edge', 'raster_gaps_box', 'raster_fix_gaps', 'raster_flatten_bumps', 'raster_fix_left', 'raster_walk_parts', 'raster_components', 'raster_comps_new',
    'raster_blob_of', 'raster_new'];
  for (const n of names) assert.equal(typeof R[n], 'function', n);
});

test('a scratch record serves a raster smaller than its biggest', () => {
  const S = R.raster_new(120, 140);
  const r = new Uint8Array(16 * 16);
  for (let y = 2; y < 13; y++) for (let x = 2; x < 13; x++) r[y * 16 + x] = 1;
  const out = new Uint8Array(16 * 16);
  const exact = new Uint8Array(16 * 16);
  R.raster_cleanup(S, out, r, 16, 16, { minFeature: [4, 4], faceRows: 3 }, null);
  R.raster_cleanup(R.raster_new(16, 16), exact, r, 16, 16, { minFeature: [4, 4], faceRows: 3 }, null);
  assert.deepEqual(out, exact);
});
