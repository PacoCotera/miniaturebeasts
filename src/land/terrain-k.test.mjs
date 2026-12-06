// Unit tests of the terrain tables: the pair table built from the set's records, the lone-plain rule, the block rule and the wander. Run: node --test src/land/terrain-k.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TV_WATER, TV_SAND, TV_PATH, TV_GRASS, TV_CLIFF, TV_THICKET, TV_SCREE, TV_COUNT, LAND_PAIR, LAND_CLIFF_LOWER, LAND_GRASS_FAMILY, LAND_KEEP,
  land_pairs_build, land_pair_ok, land_lone_plain, land_block_ok, land_wander,
} from './terrain-k.mjs';

const RULES = new URL('../../baked/land-rules/', import.meta.url).pathname;
const set = JSON.parse(readFileSync(RULES + 'set.json', 'utf8'));
const terrain = JSON.parse(readFileSync(RULES + 'terrain.json', 'utf8'));
land_pairs_build(set, terrain);

test('the pair table is symmetric and holds the set\'s pairs', () => {
  for (let a = 0; a < TV_COUNT; a++) for (let b = 0; b < TV_COUNT; b++) assert.equal(LAND_PAIR[a * TV_COUNT + b], LAND_PAIR[b * TV_COUNT + a]);
  assert.ok(land_pair_ok(TV_WATER, TV_GRASS));
  assert.ok(land_pair_ok(TV_GRASS, TV_WATER));
  assert.ok(land_pair_ok(TV_SAND, TV_GRASS));
  assert.ok(land_pair_ok(TV_PATH, TV_GRASS));
  assert.ok(!land_pair_ok(TV_WATER, TV_CLIFF));
  assert.ok(!land_pair_ok(TV_THICKET, TV_WATER));
  assert.ok(!land_pair_ok(40, TV_GRASS));
});

test('the cliff\'s lower grounds are the cliff\'s pairs but grass', () => {
  assert.equal(LAND_CLIFF_LOWER[TV_GRASS], 0);
  assert.ok(land_pair_ok(TV_CLIFF, TV_GRASS));
  for (let v = 0; v < TV_COUNT; v++) if (LAND_CLIFF_LOWER[v] === 1) assert.ok(land_pair_ok(TV_CLIFF, v));
  assert.equal(LAND_CLIFF_LOWER[TV_WATER], 0);
});

test('the constant tables', () => {
  assert.equal(LAND_GRASS_FAMILY[TV_GRASS], 1);
  assert.equal(LAND_GRASS_FAMILY[TV_SAND], 0);
  assert.equal(LAND_KEEP[TV_CLIFF], 10);
  assert.equal(LAND_KEEP[TV_GRASS], 0);
});

test('an id the terrain record does not list is a fault', () => {
  assert.throws(() => land_pairs_build({ groundPairs: [['water', 'nothing']] }, terrain));
  land_pairs_build(set, terrain);
});

test('a block of one terrain, of a legal pair, of an illegal pair, of four terrains', () => {
  assert.ok(land_block_ok(Uint8Array.from([6, 6, 6, 6]), 4));
  assert.ok(land_block_ok(Uint8Array.from([6, 2, 6, 2]), 4));
  assert.ok(!land_block_ok(Uint8Array.from([2, 8, 8, 8]), 4));
  assert.ok(!land_block_ok(Uint8Array.from([6, 2, 3, 5]), 4));
  assert.ok(land_block_ok(Uint8Array.from([2, 8, 9, 9]), 1));
});

// Grids of 5 x 5, the tile under test in the middle (k = 12).
test('a tile in a diagonal step is lone; a tile in a block is not', () => {
  const g = TV_GRASS;
  const base = new Uint8Array(25).fill(g);
  base[12] = TV_SAND;
  assert.ok(!land_lone_plain(base, 5, 12));
  base[13] = TV_SAND;
  assert.ok(!land_lone_plain(base, 5, 12));
  base[17] = TV_SAND;
  assert.ok(land_lone_plain(base, 5, 12));
});

// Water all round, the middle tile grass joined to grass on its right; a second terrain at the top left when given.
const buffer = (second) => {
  const t = new Uint8Array(25).fill(TV_WATER);
  t[12] = TV_GRASS;
  t[13] = TV_GRASS;
  if (second !== 0) t[6] = second;
  return t;
};

test('a grass tile joined on a side with two terrains round it that are no pair is lone', () => {
  assert.ok(!land_lone_plain(buffer(0), 5, 12));
  assert.ok(land_lone_plain(buffer(TV_CLIFF), 5, 12));
  assert.ok(!land_lone_plain(buffer(TV_SAND), 5, 12));
  assert.equal(land_lone_plain(buffer(TV_SCREE), 5, 12), !land_pair_ok(TV_WATER, TV_SCREE));
});

test('the wander is -2..2, a function of the tile alone, and matches the reference\'s numbers', () => {
  const seen = new Set();
  for (let n = 0; n < 200; n++) {
    const w = land_wander(7, 1, n);
    assert.ok(w >= -2 && w <= 2);
    assert.equal(w, land_wander(7, 1, n));
    seen.add(w);
  }
  assert.equal(seen.size, 5);
  assert.notDeepEqual(Array.from({ length: 30 }, (_, n) => land_wander(7, 1, n)), Array.from({ length: 30 }, (_, n) => land_wander(7, 2, n)));
  assert.equal(land_wander(1, 1, 0), 1);   // values of the reference's wanderOf
  assert.equal(land_wander(7, 2, 123), -1);
  assert.equal(land_wander(3, 1, -5), 1);
});
