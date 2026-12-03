// Unit tests of a sea cell (sea.mjs) on seed 1, with the reference's answers (isSeaCell, seaTerrain) read once: a checksum (FNV-1a over the
// bytes) of the terrain of three coast cells. tools/land/check-terrain-3.mjs compares every sea cell of the realm and 12 cells' terrain on
// the 48 seeds. Run: node --test src/land/sea.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_sea_new, land_is_sea_cell, land_sea_terrain } from './sea.mjs';
import { TV_DEEP, TV_WATER, TV_SAND } from './terrain-k.mjs';
import { kit, fnv } from './window-fixture.test.mjs';

const { C } = kit();
const S = land_sea_new();

test('a cell is sea when it is wide water that no step can enter, as the reference says', () => {
  const cells = [[0, 0, 1], [0, 1, 1], [40, 50, 0], [-1, 3, 1], [80, 99, 1], [36, 1, 1], [37, 1, 0]];
  for (const [X, Y, sea] of cells) assert.equal(land_is_sea_cell(C, S, X, Y), sea, `cell ${X},${Y}`);
});

test('the soft ground of a region is made once a seed', () => {
  land_is_sea_cell(C, S, 36, 1);
  const region = 2;   // the cell (36, 1) is in the region (2, 0)
  const wade = S.wade[region];
  assert.equal(S.seeds[region], 1);
  const before = Uint8Array.from(wade);
  land_is_sea_cell(C, S, 36, 1);
  assert.equal(S.wade[region], wade);
  assert.deepEqual(wade, before);
  assert.equal(C.W.regions[region].wade, wade, 'the region\'s record reads the soft ground');
});

test('the terrain of a sea cell on the coast: shallows, sand and deep water as the reference lays them', () => {
  const cells = [[36, 1, 316639613, 232, 274, 84], [52, 2, 3267767435, 333, 382, 42], [20, 3, 2961336178, 253, 447, 62]];
  for (const [X, Y, sum, deep, water, sand] of cells) {
    land_sea_terrain(C, S, X, Y);
    const count = (v) => S.terrain.reduce((a, t) => a + (t === v ? 1 : 0), 0);
    assert.equal(fnv(S.terrain), sum, `cell ${X},${Y}`);
    assert.deepEqual([count(TV_DEEP), count(TV_WATER), count(TV_SAND)], [deep, water, sand]);
    assert.equal(S.x0, X * 24 - 1);
    assert.equal(S.y0, Y * 28 - 1);
  }
});
