// Unit test of the set piece nearest a tile (feat-near.mjs): the nearest of the kind within reach, the first of a tie, and nothing moved
// when none lies in reach; the list measured from may be the list written to.
// Run: node --test src/rules/feat-near.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { feature_nearest } from './feat-near.mjs';
import { FEAT_CUP, FEAT_HOLE } from '../data/pieces.mjs';

const level = {
  feat_n: 4,
  feat_kind: [FEAT_CUP, FEAT_HOLE, FEAT_CUP, FEAT_CUP],
  feat_x: [10, 3, 4, 4],
  feat_y: [10, 3, 4, 2],
};
const list = (x, y) => ({ x: [x], y: [y] });

test('the nearest cup within reach, the first of a tie', () => {
  const out = list(0, 0);
  assert.equal(feature_nearest(level, FEAT_CUP, list(3, 3), 8, out), 1);
  assert.deepEqual([out.x[0], out.y[0]], [4, 4]);   // (4, 4) and (4, 2) are both one tile away: the first listed
});

test('nothing in reach: 0, and the list is left as it was', () => {
  const out = list(7, 8);
  assert.equal(feature_nearest(level, FEAT_CUP, list(20, 20), 4, out), 0);
  assert.deepEqual([out.x[0], out.y[0]], [7, 8]);
});

test('the list measured from may be the list written to', () => {
  const at = list(9, 9);
  assert.equal(feature_nearest(level, FEAT_CUP, at, 8, at), 1);
  assert.deepEqual([at.x[0], at.y[0]], [10, 10]);
});
