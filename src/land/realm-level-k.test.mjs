import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from './realm-level-k.mjs';

test('the land codes and counts are the reference\'s', () => {
  assert.deepEqual([K.L_MEADOW, K.L_POND, K.L_ROCK, K.L_WOOD, K.L_WATER], [0, 1, 2, 3, 4]);
  assert.deepEqual([K.ZONE_MIN, K.SADDLE_SCANS, K.MERGE_ROUNDS, K.JOIN_ROUNDS], [4, 64, 4, 8]);
  assert.deepEqual([K.EDIT, K.EDIT_CUT], [0.16, 0.9]);
});

test('the neighbour tables go clockwise from north, the sides north, east, south, west', () => {
  assert.deepEqual(Array.from(K.NB8_DX), [0, 1, 1, 1, 0, -1, -1, -1]);
  assert.deepEqual(Array.from(K.NB8_DY), [-1, -1, 0, 1, 1, 1, 0, -1]);
  assert.deepEqual(Array.from(K.SIDE_DX), [0, 1, 0, -1]);
  assert.deepEqual(Array.from(K.SIDE_DY), [-1, 0, 1, 0]);
});
