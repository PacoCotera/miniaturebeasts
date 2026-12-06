import test from 'node:test';
import assert from 'node:assert/strict';
import { push_dest, copy_dests, mark_dest, add_far_and_bridges } from './roads-dest.mjs';
import { make_bridges } from './roads-bridges.mjs';
import { DK_SPRING, DK_STREAM_MOUTH, DK_FORD, FK_STREAM, KIND_LAKE } from './features-k.mjs';
import { DK_FAR, DK_BRIDGE, FK_BRIDGE, FK_LAND, HEART_OWN, HEART_LANDMARK, SIZE } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

test('the features\' destinations are copied as they are, the feature as a kind and a number', () => {
  const R = record();
  copy_dests(R);
  assert.equal(R.nd, 3);
  assert.deepEqual(Array.from(R.d_kind.subarray(0, 3)), [DK_SPRING, DK_STREAM_MOUTH, DK_FORD]);
  assert.deepEqual(Array.from(R.d_c.subarray(0, 3)), [at(5, 12), at(12, 6), at(13, 14)]);
  assert.equal(R.d_fk[0], FK_STREAM);
  assert.equal(R.d_fn[1], 1);
  assert.equal(R.d_index[2], 2);
  assert.equal(R.d_branch[0], 0);
});

test('a destination past the size is counted and refused', () => {
  const R = record();
  R.nd = SIZE.DESTS;
  assert.equal(push_dest(R, DK_FORD, 5, FK_LAND, 0, 0), -1);
  assert.equal(R.over, 1);
});

test('a destination marks its cell and every cell within two as too near', () => {
  const R = record();
  mark_dest(R, at(5, 5));
  assert.equal(R.is_dest[at(5, 5)], 1);
  assert.equal(R.is_dest[at(5, 6)], 0);
  assert.equal(R.near3[at(7, 7)], 1);
  assert.equal(R.near3[at(8, 5)], 0);
});

test('each bridge\'s middle is a destination, the land\'s own', () => {
  const R = record();
  make_bridges(R);
  copy_dests(R);
  add_far_and_bridges(R);
  const d = R.nd - 1;
  assert.equal(R.d_kind[d], DK_BRIDGE);
  assert.equal(R.d_c[d], R.br_cells[0]);
  assert.equal(R.d_fk[d], FK_BRIDGE);
  assert.equal(R.d_heart[d], HEART_OWN);
  assert.equal(R.nfar, 0);
});

test('a lake with a far shore of four steps gets a far-shore destination, if no destination is near it', () => {
  const I = fixture();
  I.F.ds_c[2] = at(13, 17);
  const lake = [];
  for (let y = 10; y <= 12; y++) for (let x = 11; x <= 13; x++) lake.push(at(x, y));
  for (const c of lake) {
    I.land[c] = 4;
    I.walk[c] = 0;
  }
  I.F.w.nbodies = 2;
  I.F.w.body_kind = Uint8Array.from([0, KIND_LAKE]);
  I.F.w.body_start = Int32Array.from([0, 36]);
  I.F.w.body_count = Int32Array.from([36, lake.length]);
  I.F.w.body_cells = Int32Array.from([...I.F.w.body_cells, ...lake]);
  const R = record(I);
  copy_dests(R);
  add_far_and_bridges(R);
  assert.equal(R.nfar, 1);
  assert.equal(R.far_body[0], 1);
  const d = R.far_dest[0];
  assert.ok(d >= 0);
  assert.equal(R.d_kind[d], DK_FAR);
  assert.equal(R.d_fk[d], KIND_LAKE);
  assert.equal(R.d_heart[d], HEART_LANDMARK);
});
