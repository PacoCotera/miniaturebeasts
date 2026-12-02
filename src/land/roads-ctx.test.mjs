import test from 'node:test';
import assert from 'node:assert/strict';
import { road_h32, rim_of, deep_water, walk_b, slot_of, roads_make } from './roads-ctx.mjs';
import { fixture, record, at, NR } from './roads-fixture.test.mjs';

test('the hash is a 32-bit number that moves with each of its three inputs', () => {
  const h = road_h32(7, 100, 31);
  assert.ok(h >= 0 && h < 2 ** 32 && Number.isInteger(h));
  assert.notEqual(h, road_h32(8, 100, 31));
  assert.notEqual(h, road_h32(7, 101, 31));
  assert.notEqual(h, road_h32(7, 100, 32));
  assert.equal(h, road_h32(7, 100, 31));
});

test('the rim distance, deep water, bridge cells and the region slot read the realm', () => {
  const R = record();
  assert.equal(rim_of(R, at(0, 5)), 0);
  assert.equal(rim_of(R, at(3, 6)), 3);
  assert.equal(deep_water(R, at(7, 5)), true);
  assert.equal(deep_water(R, at(6, 5)), false);
  R.ford[at(7, 5)] = 1;
  assert.equal(deep_water(R, at(7, 5)), false);
  assert.equal(walk_b(R, at(8, 5)), false);
  R.baxis[at(8, 5)] = 1;
  assert.equal(walk_b(R, at(8, 5)), true);
  assert.equal(slot_of(R, at(3, 6)), 0);
  assert.equal(slot_of(R, at(12, 6)), 1);
});

test('the record holds the grid, its arrays a cell, and the lists empty', () => {
  const R = roads_make(fixture(), null);
  assert.equal(R.nr, NR);
  assert.equal(R.na, 2);
  assert.equal(R.nb, 1);
  assert.equal(R.wander.length, NR);
  assert.equal(R.pv[0], -2);
  assert.equal(R.reach[0], -1);
  assert.equal(R.nlists, 0);
  assert.equal(R.over, 0);
});
