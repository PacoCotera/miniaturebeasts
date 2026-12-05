import test from 'node:test';
import assert from 'node:assert/strict';
import { trim_ends } from './roads-trim.mjs';
import { spots_start } from './roads-spots.mjs';
import { list_add } from './roads-lists.mjs';
import { make_side } from './roads-fields.mjs';
import { copy_dests } from './roads-dest.mjs';
import { reach_start } from './roads-holes.mjs';
import { LK_TREE } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

function trail_run(x0, x1, y) {
  const R = record(fixture());
  make_side(R);
  copy_dests(R);
  const cells = [];
  for (let x = x0; x <= x1; x++) cells.push(at(x, y));
  list_add(R, Int32Array.from(cells), cells.length, false, LK_TREE);
  for (const c of cells) R.on_arr[c] = 1;
  reach_start(R);
  spots_start(R);
  return R;
}

function list_cells(R, i) {
  return Array.from(R.ls_cells.subarray(R.ls_start[i], R.ls_start[i] + R.ls_count[i]));
}

test('a lone path with nothing on it at either end stays', () => {
  const R = trail_run(2, 5, 9);
  trim_ends(R);
  assert.equal(R.nlists, 1);
  assert.deepEqual(list_cells(R, 0), [at(2, 9), at(3, 9), at(4, 9), at(5, 9)]);
  assert.equal(R.stats.endsLeft, 2);
  assert.equal(R.stats.endsCut, 0);
});

test('a dead end is cut back to the last cell that shows something, whatever its length', () => {
  const R = trail_run(2, 5, 9);
  R.ford[at(3, 9)] = 1;
  R.ford[at(4, 9)] = 1;
  trim_ends(R);
  assert.equal(R.nlists, 1);
  assert.deepEqual(list_cells(R, 0), [at(3, 9), at(4, 9)]);
  assert.equal(R.stats.endsCut, 2);
});

test('a list cut to a single cell is gone', () => {
  const R = trail_run(2, 5, 9);
  R.ford[at(3, 9)] = 1;
  trim_ends(R);
  assert.equal(R.nlists, 0);
  assert.equal(R.ncells, 0);
});
