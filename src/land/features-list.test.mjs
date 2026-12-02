import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { land_features } from './features.mjs';
import { feature_at, index_in } from './features-list.mjs';
import { KIND_RIVER, KIND_LAKE, KIND_POND, FK_STREAM, FK_FALLS, FK_ESC } from './features-k.mjs';
import { scene, at } from './features-fixture.test.mjs';

function run() {
  const J = scene();
  return land_features({ ...J, cuts: land_cuts(J) });
}

test('the list holds bodies, streams, falls and escarpments in that order', () => {
  const F = run();
  assert.equal(F.nlist, 7);
  assert.deepEqual(Array.from(F.ls_kind.subarray(0, 7)), [KIND_RIVER, KIND_LAKE, KIND_POND, FK_STREAM, FK_STREAM, FK_FALLS, FK_ESC]);
  assert.deepEqual(Array.from(F.ls_n.subarray(0, 7)), [0, 1, 2, 0, 1, 0, 0]);
});

test('a feature is found by its kind and its index among that kind', () => {
  const F = run();
  assert.equal(feature_at(F, KIND_LAKE, 1), 1);
  assert.equal(feature_at(F, FK_STREAM, 1), 4);
  assert.equal(feature_at(F, FK_FALLS, 0), 5);
  assert.equal(feature_at(F, FK_ESC, 0), 6);
});

test('a feature keeps its cells in order: a falls is its lip and its foot, a stream its line', () => {
  const F = run();
  assert.equal(F.ls_count[5], 2);
  assert.equal(F.ls_cells[F.ls_start[5]], at(7, 10));
  assert.equal(F.ls_cells[F.ls_start[5] + 1], at(7, 11));
  assert.equal(F.ls_count[3], 8);
  assert.equal(F.ls_cells[F.ls_start[3]], at(7, 7));
  assert.equal(F.ls_count[6], 6);
});

test('index_in tells where a cell stands along a feature, 0 when it is not there', () => {
  const F = run();
  assert.equal(index_in(F, 3, at(7, 11)), 4);
  assert.equal(index_in(F, 3, at(1, 1)), 0);
  assert.equal(index_in(F, 0, at(12, 10)), 9);
});
