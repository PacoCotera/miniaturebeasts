import test from 'node:test';
import assert from 'node:assert/strict';
import { make_decor } from '../../tools/rigs/decor-fixture.mjs';
import { flags_of, plain_of, lip_of, near9, is_foot, is_flank, part_world, way_cell, way_zone,
    extent_clear_world } from './decor-class.mjs';
import { PART } from './relief.mjs';

test('flags: water is solid, the path a trail, the cliff\'s ring a solid lip, grass free, outside the map solid', () => {
  const D = make_decor();
  assert.equal(flags_of(D, 22, 22), 1);
  assert.equal(flags_of(D, 30, 10), 2);
  assert.equal(flags_of(D, 40, 40), 1 | 4);
  assert.equal(flags_of(D, 46, 40), 0);
  assert.equal(flags_of(D, 30, 30), 0);
  assert.equal(flags_of(D, -3, 5), 1);
  assert.equal(flags_of(D, 64, 5), 1);
});

test('the raised block\'s parts: top, ring, the face rows under a south lip, the foot row, the way up\'s cut', () => {
  const D = make_decor();
  assert.equal(part_world(D, 46, 40), PART.TOP);
  assert.equal(part_world(D, 42, 46), PART.RING);
  assert.equal(part_world(D, 42, 47), PART.FACE);
  assert.equal(part_world(D, 42, 49), PART.FACE);
  assert.equal(part_world(D, 42, 50), PART.FOOT);
  assert.equal(part_world(D, 45, 46), PART.WAY);
  assert.ok(lip_of(D, 42, 47) && !lip_of(D, 42, 50));
  assert.ok(is_foot(D, 42, 50) && is_foot(D, 42, 48) && !is_foot(D, 42, 51));
  assert.ok(is_flank(D, 39, 40) && !is_flank(D, 30, 30));
});

test('a plain tile has one ground under it and its neighbours; the pond\'s shore is not plain', () => {
  const D = make_decor();
  assert.ok(plain_of(D, 5, 5));
  assert.ok(!plain_of(D, 18, 22));
  assert.ok(!plain_of(D, 19, 22));
  assert.ok(plain_of(D, 46, 40));
  assert.ok(!plain_of(D, 40, 40));
  assert.ok(!plain_of(D, 39, 40));
});

test('near9 asks the class bit of the nine tiles round', () => {
  const D = make_decor();
  assert.ok(near9(D, 21, 21, 1));
  assert.ok(near9(D, 30, 11, 2));
  assert.ok(!near9(D, 30, 30, 1));
  assert.ok(near9(D, 41, 38, 4));
});

test('the way up\'s cells and the zone kept clear round them', () => {
  const D = make_decor();
  assert.ok(way_cell(D, 45, 46) && way_cell(D, 46, 46));
  assert.ok(!way_cell(D, 44, 46) && !way_cell(D, 45, 47));
  assert.ok(way_zone(D, 44, 46) && way_zone(D, 47, 50));
  assert.ok(!way_zone(D, 43, 46) && !way_zone(D, 30, 30));
});

test('a tree\'s extent is clear of the cliff\'s parts', () => {
  const D = make_decor();
  assert.ok(extent_clear_world(D, 30, 30, 0));
  assert.ok(!extent_clear_world(D, 42, 47, 0));
});
