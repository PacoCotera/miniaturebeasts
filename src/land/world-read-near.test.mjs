// Unit tests of the ways up near a world tile (world-read-near.mjs) on seed 1, with the reference's answers (landOf's wayups and
// wayupsNear) read once. tools/land/check-terrain-3.mjs compares 20,000 tiles a seed on the 48 seeds. Run:
// node --test src/land/world-read-near.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_of_new, land_of } from './world-read.mjs';
import { land_near_all } from './world-read-near.mjs';
import { ways_new } from './decor.mjs';
import { kit } from './window-fixture.test.mjs';

const { C } = kit();
const words = Object.keys(JSON.parse(readFileSync(new URL('../../baked/land-rules/map-rules.json', import.meta.url), 'utf8')).biomes);

test('the ways up of the realm are the reference\'s 134 of seed 1, in the stairs\' order', () => {
  const L = land_of_new(words);
  land_of(C, L);
  land_near_all(L);
  assert.equal(L.all.n, 134);
  assert.deepEqual([L.all.x[0], L.all.y[0], L.all.w[0], L.all.h[0]], [327, 106, 2, 1]);
  assert.deepEqual([L.all.x[133], L.all.y[133]], [1805, 2697]);
});

test('the ways up near a tile are found from the tile of the way up itself, and none far from any stair', () => {
  const L = land_of_new(words);
  land_of(C, L);
  const out = ways_new();
  assert.equal(L.ways(L.rec, 327, 106, out), 1);
  assert.deepEqual([out.x[0], out.y[0], out.w[0], out.h[0]], [327, 106, 2, 1]);
  assert.equal(L.ways(L.rec, 700, 1130, out), 0);
  assert.equal(L.ways(L.rec, -100, 5, out), 0, 'a tile whose cell is beyond the realm');
});
