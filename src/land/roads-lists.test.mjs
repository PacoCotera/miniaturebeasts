import test from 'node:test';
import assert from 'node:assert/strict';
import { list_begin, list_push, list_end, list_add, list_mark } from './roads-lists.mjs';
import { SIZE } from './roads-k.mjs';
import { record } from './roads-fixture.test.mjs';

test('a list is written cell by cell and closed with its kind', () => {
  const R = record();
  list_begin(R);
  list_push(R, 5);
  list_push(R, 6);
  assert.equal(list_end(R, 3), 0);
  assert.equal(R.ls_start[0], 0);
  assert.equal(R.ls_count[0], 2);
  assert.equal(R.ls_kind[0], 3);
  assert.equal(list_add(R, Int32Array.from([1, 2, 3]), 3, true, 4), 1);
  assert.deepEqual(Array.from(R.ls_cells.subarray(R.ls_start[1], R.ls_start[1] + 3)), [3, 2, 1]);
});

test('list_mark marks every cell of a list', () => {
  const R = record();
  list_add(R, Int32Array.from([4, 9]), 2, false, 0);
  const bytes = new Uint8Array(20);
  list_mark(R, 0, bytes);
  assert.equal(bytes[4] + bytes[9], 2);
  assert.equal(bytes[5], 0);
});

test('a list or a cell past the size is counted in over and dropped', () => {
  const R = record();
  R.nlists = SIZE.LISTS;
  list_begin(R);
  list_push(R, 1);
  assert.equal(list_end(R, 0), -1);
  assert.equal(R.over, 1);
  assert.equal(R.ncells, 0);
  R.nlists = 0;
  R.ncells = SIZE.LIST_CELLS;
  list_push(R, 1);
  assert.equal(R.over, 2);
  assert.equal(R.ncells, SIZE.LIST_CELLS);
});
