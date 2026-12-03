import test from 'node:test';
import assert from 'node:assert/strict';
import { land_region } from './region.mjs';
import { land_region_new } from './region-rec.mjs';
import { seed_world } from './region-fixture.test.mjs';
import { cell_dist } from './edge.mjs';
import { BIOME_COUNT } from './biome.mjs';

test('every region of the first seed passes its checks, with a gate, five starts, six outposts and a stair', () => {
  const W = seed_world();
  assert.equal(W.regions.length, 25);
  for (const G of W.regions) {
    assert.equal(G.nfails, 0);
    assert.ok(G.gate >= 0 && G.deep >= 0);
    assert.equal(G.nsp, 5);
    assert.equal(G.ndp, 6);
    assert.ok(G.ncross >= 1);
    assert.ok(G.biome >= 0 && G.biome < BIOME_COUNT);
    assert.ok(cell_dist(G.spawns[0], G.gate) >= 2);
  }
});

test('a region is a window onto the realm: its cells are the realm\'s, but for the pieces and the island', () => {
  const W = seed_world();
  const G = W.regions[7];
  let differ = 0;
  for (let c = 0; c < 320; c++) {
    const w = (G.ay * 20 + ((c / 16) | 0)) * 80 + G.ax * 16 + (c % 16);
    if (G.land[c] !== W.realm.land[w]) differ++;
    assert.equal(G.level[c], G.island[c] ? 0 : W.realm.level[w]);
  }
  assert.ok(differ < 40);
});

test('made again on the same realm a region comes out the same, and a piece attempt moves only the pieces', () => {
  const W = seed_world();
  const a = land_region(W.realm, 2, 2, 0, land_region_new());
  const b = land_region(W.realm, 2, 2, 0, land_region_new());
  assert.deepEqual(a.land, b.land);
  assert.deepEqual(a.spawns, b.spawns);
  const c = land_region(W.realm, 2, 2, 1, land_region_new());
  assert.deepEqual(a.level, c.level);
  assert.deepEqual(a.edge, c.edge);
  assert.deepEqual(a.comp, c.comp);
  assert.notDeepEqual(a.spawns, c.spawns);
});

test('the borders agree: a side of one region is the neighbour\'s first cells', () => {
  const W = seed_world();
  const A = W.regions[6];
  const B = W.regions[7];
  for (let i = 0; i < 20; i++) {
    assert.equal(A.bd_oland[1 * 20 + i], W.realm.land[(A.ay * 20 + i) * 80 + B.ax * 16]);
    assert.equal(A.bd_has[1 * 20 + i], 1);
  }
});
