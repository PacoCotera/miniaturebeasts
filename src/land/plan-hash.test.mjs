// The plan's hashes against the reference's own (gen7/places.mjs unit, and hash of logic/world.mjs): values read from the reference at f901589.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unit_flip, unit_wall, unit_layout, unit_cand, unit_heart, hash_wallkind, patch_lattice } from './plan-hash.mjs';

test('the units are the reference hash over 100000', () => {
  assert.equal(unit_flip(1, 21, 20, 3, 4), 0.36569);
  assert.equal(unit_wall(1, 21, 20, 6, 8), 0.07041);
  assert.equal(unit_layout(1, 21, 20, 'sleepers-bed'), 0.27387);
  assert.equal(unit_cand(1, 21, 20, 'nook', 5, 9), 0.01068);
  assert.equal(unit_heart(1, 21, 20, 7), 0.97603);
});

test('the wall kind hash is whole and unsigned', () => {
  assert.equal(hash_wallkind(1, 21, 20, 6, 8), 1090551551);
});

test('the patch lattice is the reference hash over 10007', () => {
  assert.equal(patch_lattice(1, 21, 20, 'bed-meadow-3', 2, -1), 0.49025682022584194);
});
