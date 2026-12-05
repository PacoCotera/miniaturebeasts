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

function trail_run(first, last, row) {
  const roads = record(fixture());
  make_side(roads);
  copy_dests(roads);
  const cells = [];
  for (let x = first; x <= last; x++) cells.push(at(x, row));
  list_add(roads, Int32Array.from(cells), cells.length, false, LK_TREE);
  for (const cell of cells) roads.on_arr[cell] = 1;
  reach_start(roads);
  spots_start(roads);
  return roads;
}

function list_cells(roads, i) {
  return Array.from(roads.ls_cells.subarray(roads.ls_start[i], roads.ls_start[i] + roads.ls_count[i]));
}

test('a lone path with nothing on it at either end stays', () => {
  const roads = trail_run(2, 5, 9);
  trim_ends(roads);
  assert.equal(roads.nlists, 1);
  assert.deepEqual(list_cells(roads, 0), [at(2, 9), at(3, 9), at(4, 9), at(5, 9)]);
  assert.equal(roads.stats.endsLeft, 2);
  assert.equal(roads.stats.endsCut, 0);
});

test('a dead end is cut back to the last cell that shows something, whatever its length', () => {
  const roads = trail_run(2, 5, 9);
  roads.ford[at(3, 9)] = 1;
  roads.ford[at(4, 9)] = 1;
  trim_ends(roads);
  assert.equal(roads.nlists, 1);
  assert.deepEqual(list_cells(roads, 0), [at(3, 9), at(4, 9)]);
  assert.equal(roads.stats.endsCut, 2);
});

test('a list cut to a single cell is gone', () => {
  const roads = trail_run(2, 5, 9);
  roads.ford[at(3, 9)] = 1;
  trim_ends(roads);
  assert.equal(roads.nlists, 0);
  assert.equal(roads.ncells, 0);
});
