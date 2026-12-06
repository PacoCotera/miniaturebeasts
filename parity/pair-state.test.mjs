import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pair_diff } from './pair-state.mjs';

// Two sides of one screen with no Loika met; `cell` is the place each reads (a map's cursor, or where he is).
const side = (cell, x = null, y = null) => ({ phase: 0, seed: 1, cell, x, y, named: {}, named_ids: [] });

test('a pair on the start map with the cursors on two cells says so', () => {
  assert.deepEqual(pair_diff(side(196), side(29)).diff, ['place 196 vs 29']);
});

test('a pair on the same cell with no tile on either side is equal', () => {
  assert.deepEqual(pair_diff(side(196), side(196)).diff, []);
});

test('a pair on foot on the same cell and two tiles says the tile', () => {
  assert.deepEqual(pair_diff(side(196, 3, 4), side(196, 3, 5)).diff, ['tile 3,4 vs 3,5']);
});
