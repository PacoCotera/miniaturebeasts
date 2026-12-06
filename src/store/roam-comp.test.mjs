// Unit tests of store/roam-comp.mjs: the walkable part of a land as the reference's G.comp. Run: node --test src/store/roam-comp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { roam_comp } from './roam-comp.mjs';
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { EDGE_OPEN, EDGE_RAMP } from '../data/turn.mjs';

const CLIFF = 1;

function realm_make(edge_kind) {
  return { pass: new Uint8Array(MAP_CELLS).fill(1), edge: new Uint8Array(2 * MAP_CELLS).fill(edge_kind) };
}

test('a land whose edges are all open is one walkable part', () => {
  assert.equal(roam_comp(realm_make(EDGE_OPEN)).every((cell) => cell === 1), true);
});

test('a land whose edges are all shut has none', () => {
  assert.equal(roam_comp(realm_make(255)).every((cell) => cell === 0), true);
});

test('a cliff splits the land: the larger side is the part, and a ramp joins again', () => {
  const realm = realm_make(EDGE_OPEN);
  for (let x = 0; x < MAP_W; x++) realm.edge[2 * (4 * MAP_W + x) + 1] = CLIFF;   // the south side of row 4: rows 0 to 4 above, the rest below
  const comp = roam_comp(realm);
  assert.equal(comp[0], 0);
  assert.equal(comp[5 * MAP_W], 1);
  realm.edge[2 * (4 * MAP_W + 3) + 1] = EDGE_RAMP;
  assert.equal(roam_comp(realm).every((cell) => cell === 1), true);
});

test('a cell nobody can stand on is no part of it', () => {
  const realm = realm_make(EDGE_OPEN);
  realm.pass[0] = 0;
  assert.equal(roam_comp(realm)[0], 0);
  assert.equal(roam_comp(realm)[1], 1);
});

test('two parts of one size: the one that starts on the lower cell', () => {
  const realm = realm_make(CLIFF);
  realm.edge[2 * 0] = EDGE_OPEN;   // cells 0 and 1
  realm.edge[2 * 10] = EDGE_OPEN;  // cells 10 and 11
  const comp = roam_comp(realm);
  assert.deepEqual([comp[0], comp[1], comp[10], comp[11]], [1, 1, 0, 0]);
});
