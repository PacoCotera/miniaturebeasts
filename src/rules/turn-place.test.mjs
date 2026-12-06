// Unit tests of rules/turn-place.mjs: the kind of place the turn's lines name for some cells. Run: node --test src/rules/turn-place.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_place_kind } from './turn-place.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { LAND_WATER, LAND_CLIFF, EDGE_CLIFF, EDGE_RAMP, TURN_PLACE_SHALLOWS, TURN_PLACE_CLIFF } from '../data/turn.mjs';

const MEADOW = 0;
const WOOD = 3;

function realm_make() {
  return { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), edge: new Uint8Array(2 * MAP_CELLS) };
}

const at = (x, y) => y * MAP_W + x;

test('the land most of the cells lie on, the first when equal', () => {
  const realm = realm_make();
  realm.land[at(8, 8)] = WOOD;
  realm.land[at(9, 8)] = WOOD;
  assert.equal(turn_place_kind(realm, [at(8, 8), at(9, 8), at(8, 9)], 3), WOOD);
  assert.equal(turn_place_kind(realm, [at(8, 8), at(8, 9)], 2), MEADOW);
});

test('a cliff cell or a stair side within two cells of the middle makes it the cliff', () => {
  const realm = realm_make();
  realm.land[at(10, 8)] = LAND_CLIFF;
  assert.equal(turn_place_kind(realm, [at(8, 8)], 1), TURN_PLACE_CLIFF);
  assert.equal(turn_place_kind(realm, [at(7, 8)], 1), MEADOW);
  realm.edge[2 * at(5, 5) + 1] = EDGE_RAMP;   // the south side of (5, 5)
  assert.equal(turn_place_kind(realm, [at(5, 6)], 1), TURN_PLACE_CLIFF);
  assert.equal(turn_place_kind(realm, [at(5, 9)], 1), MEADOW);   // both cells of the side count: (5, 5) and (5, 6)
  realm.edge[2 * at(12, 12)] = EDGE_CLIFF;    // the east side of (12, 12), read from (13, 12) too
  assert.equal(turn_place_kind(realm, [at(14, 12)], 1), TURN_PLACE_CLIFF);
});

test('water that is no ford beside the middle makes it the shallows; a ford does not', () => {
  const realm = realm_make();
  realm.land[at(8, 8)] = LAND_WATER;
  realm.pass[at(8, 8)] = 0;
  assert.equal(turn_place_kind(realm, [at(9, 9)], 1), TURN_PLACE_SHALLOWS);
  assert.equal(turn_place_kind(realm, [at(10, 9)], 1), MEADOW);
  realm.pass[at(8, 8)] = 1;
  assert.equal(turn_place_kind(realm, [at(9, 9)], 1), MEADOW);
});

test('the middle of the cells is rounded half up', () => {
  const realm = realm_make();
  realm.land[at(11, 8)] = LAND_CLIFF;
  assert.equal(turn_place_kind(realm, [at(8, 8), at(9, 8)], 2), TURN_PLACE_CLIFF);   // the middle is (9, 8): the cliff is 2 away
  assert.equal(turn_place_kind(realm, [at(7, 8), at(8, 8)], 2), MEADOW);             // the middle is (8, 8): 3 away
});
