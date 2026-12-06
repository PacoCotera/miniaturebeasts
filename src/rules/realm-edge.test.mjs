// Unit tests of rules/realm-edge.mjs: each way reads the side the cell keeps or its neighbour's. Run: node --test src/rules/realm-edge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { realm_edge } from './realm-edge.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';

const CELL = 5 * MAP_W + 5;

test('right and down read the cell\'s own east and south sides', () => {
  const realm = { edge: new Uint8Array(2 * MAP_CELLS) };
  realm.edge[2 * CELL] = 1;
  realm.edge[2 * CELL + 1] = 2;
  assert.equal(realm_edge(realm, CELL, 3), 1);
  assert.equal(realm_edge(realm, CELL, 1), 2);
});

test('left and up read the neighbour\'s east and south sides', () => {
  const realm = { edge: new Uint8Array(2 * MAP_CELLS) };
  realm.edge[2 * (CELL - 1)] = 3;
  realm.edge[2 * (CELL - MAP_W) + 1] = 4;
  assert.equal(realm_edge(realm, CELL, 2), 3);
  assert.equal(realm_edge(realm, CELL, 0), 4);
});
