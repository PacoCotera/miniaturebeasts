// The land beside each side of the Meadows: the table is the one tools/bake-land-beside.mjs makes from the realm's atlas and the baked
// folders, and where a place holds stones its row of side codes (stones.bin) agrees with it on every side that leads off the map.
// Run: node --test src/data/land-beside.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LAND_BESIDE, LAND_BESIDE_KIND } from './land-beside.mjs';
import { LAND_NONE } from './map.mjs';
import { SET_SEEDS, SET_LAND_DIR } from './sets.mjs';
import { land_beside_all, land_kind_beside_all } from '../../tools/bake-land-beside.mjs';
import { stones_new } from '../state/stones.mjs';
import { stones_load } from '../store/stones.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { MAP_CELLS } from './expedition.mjs';

const baked = new URL('../../baked/', import.meta.url).pathname;
const here = existsSync(baked + SET_LAND_DIR);   // a CI checkout holds no baked/land: the two tests run in the gate on the dev machine
const SIDE_CODE_MORE_LAND = 1;   // the manifest's code for the map's edge with land beyond (docs/place-format.md)

test('the table is what the tool makes from the atlas and the baked folders', { skip: !here }, () => {
  assert.deepEqual(LAND_BESIDE, land_beside_all(baked).flat());
  assert.deepEqual(LAND_BESIDE_KIND, land_kind_beside_all(baked).flat());
  assert.equal(LAND_BESIDE.length, SET_SEEDS.length * 4);
});

test('a place with stones says more land on every border side the table names a land beside', { skip: !here }, () => {
  let rows = 0, border = 0, without = 0;
  SET_SEEDS.forEach((seed, i) => {
    const stones = stones_new();
    stones_load(stones, new Uint8Array(readFileSync(baked + SET_LAND_DIR + seed + '/stones.bin')));
    for (let cell = 0; cell < MAP_CELLS; cell++) {
      for (let side = 0; side < 4; side++) {
        if (realm_neighbour(cell, side) >= 0) continue;
        border++;
        if (stones.w[cell] === 0) { without++; continue; }
        rows++;
        const more = stones.sides[cell * 4 + side] === SIDE_CODE_MORE_LAND;
        assert.equal(more, LAND_BESIDE[i * 4 + side] !== LAND_NONE, 'seed ' + seed + ' cell ' + cell);
      }
    }
  });
  console.log('border sides ' + border + ': ' + rows + ' with a row agree, ' + without + ' have no row');
});
