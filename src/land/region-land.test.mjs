import test from 'node:test';
import assert from 'node:assert/strict';
import { region_copy, region_bodies, region_fords, region_island } from './region-land.mjs';
import { land_region_new } from './region-rec.mjs';
import { seed_world, hand_region, MW } from './region-fixture.test.mjs';
import { L_WATER, L_MEADOW } from './realm-level-k.mjs';

test('a region copies the realm\'s cells of its slot, and the coast only when the realm has one', () => {
  const W = seed_world();
  const G = land_region_new();
  W.realm.coast_on = 1;
  region_copy(G, W.realm, 1, 2);
  const w = (2 * 20 + 3) * 80 + 16 + 5;
  assert.equal(G.land[3 * MW + 5], W.realm.land[w]);
  assert.equal(G.level[3 * MW + 5], W.realm.level[w]);
  assert.equal(G.coast.reduce((a, b) => a + b, 0), 0);
  region_copy(G, W.realm, 0, 0);
  assert.ok(G.coast.reduce((a, b) => a + b, 0) > 0);
  W.realm.coast_on = 1;
});

test('water bodies are 4-connected and numbered by their lowest cell', () => {
  const G = hand_region();
  G.land[2 * MW + 2] = L_WATER;
  region_bodies(G);
  assert.equal(G.nbodies, 2);
  assert.equal(G.wbody[12], 0);
  assert.equal(G.wbody[19 * MW + 12], 0);
  assert.equal(G.wbody[2 * MW + 2], 1);
  assert.equal(G.wbody[0], -1);
});

test('a river with one ford is topped up to two, on a one-cell-wide stretch between banks', () => {
  const G = hand_region();
  G.ford[14 * MW + 12] = 0;
  G.seed = 3;
  region_bodies(G);
  region_fords(G, 0, 0);
  let n = 0;
  for (let c = 0; c < 320; c++) n += G.ford[c];
  assert.equal(n, 2);
  assert.equal(G.ford[5 * MW + 12], 1);
  const H = hand_region();
  H.seed = 3;
  region_bodies(H);
  region_fords(H, 0, 0);
  assert.equal(H.ford.reduce((a, b) => a + b, 0), 2);
});

test('the swim island: the middle of a lake with dry land two cells away across one water cell', () => {
  const G = hand_region();
  for (let y = 7; y <= 9; y++) for (let x = 4; x <= 6; x++) G.land[y * MW + x] = L_WATER;
  region_bodies(G);
  region_island(G, 0, 0);
  assert.equal(G.island[8 * MW + 5], 1);
  assert.equal(G.land[8 * MW + 5], L_MEADOW);
  assert.equal(G.level[8 * MW + 5], 0);
  assert.equal(G.island.reduce((a, b) => a + b, 0), 1);
});

test('no island in a river', () => {
  const G = hand_region();
  region_bodies(G);
  region_island(G, 0, 0);
  assert.equal(G.island.reduce((a, b) => a + b, 0), 0);
});
