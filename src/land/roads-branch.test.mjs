import test from 'node:test';
import assert from 'node:assert/strict';
import { branch_to, join_dest } from './roads-branch.mjs';
import { push_dest } from './roads-dest.mjs';
import { DK_PASS } from './features-k.mjs';
import { LK_DEST, DK_REACH, FK_LAND } from './roads-k.mjs';
import { record, at } from './roads-fixture.test.mjs';

function with_trail() {
  const R = record();
  for (let y = 10; y <= 14; y++) R.on_arr[at(4, y)] = 1;
  return R;
}

test('a branch is the shortest walk to the trail, from the cell back to the trail cell', () => {
  const R = with_trail();
  const n = branch_to(R, at(6, 12), R.on_arr, 6);
  assert.equal(n, 3);
  assert.deepEqual(Array.from(R.bt_cells.subarray(0, n)), [at(4, 12), at(5, 12), at(6, 12)]);
  assert.equal(R.pv[at(6, 12)], -2);
});

test('no trail within the reach is no branch, and the scratch is left clean', () => {
  const R = with_trail();
  assert.equal(branch_to(R, at(6, 12), R.on_arr, 1), 0);
  for (let c = 0; c < R.nr; c++) assert.equal(R.pv[c], -2);
});

test('a branch does not cross the river or a level', () => {
  const R = with_trail();
  assert.equal(branch_to(R, at(9, 12), R.on_arr, 12), 0);
  const B = record();
  B.on_arr[at(3, 6)] = 1;
  assert.equal(branch_to(B, at(5, 6), B.on_arr, 6), 0);
});

test('a destination off the trail within DEST_REACH is joined by a list of kind dest, from the destination to the trail', () => {
  const R = with_trail();
  const d = push_dest(R, DK_REACH, at(6, 12), FK_LAND, 0, 3);
  join_dest(R, d);
  assert.equal(R.nlists, 1);
  assert.equal(R.ls_kind[0], LK_DEST);
  assert.deepEqual(Array.from(R.ls_cells.subarray(0, 3)), [at(6, 12), at(5, 12), at(4, 12)]);
  assert.equal(R.d_branch[d], 1);
  assert.equal(R.on_arr[at(5, 12)], 1);
  assert.equal(R.stats.destBranches, 1);
});

test('a pass, a destination on the trail and one the trail cannot reach get no branch', () => {
  const R = with_trail();
  const pass = push_dest(R, DK_PASS, at(6, 12), FK_LAND, 0, 3);
  const on = push_dest(R, DK_REACH, at(4, 11), FK_LAND, 0, 3);
  const far = push_dest(R, DK_REACH, at(13, 3), FK_LAND, 0, 3);
  for (const d of [pass, on, far]) join_dest(R, d);
  assert.equal(R.nlists, 0);
});
