import test from 'node:test';
import assert from 'node:assert/strict';
import { region_comp } from './region-comp.mjs';
import { region_cliffs } from './region-edges.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';
import { EDGE_RAMP } from './edge.mjs';
import { land_region_new } from './region-rec.mjs';
import { L_WATER } from './realm-level-k.mjs';

const count = (a) => a.reduce((x, y) => x + y, 0);

test('the walkable part is the largest 4-connected set: the low ground when no stair joins the plateau', () => {
  const G = hand_region();
  region_cliffs(G);
  region_comp(G);
  assert.equal(count(G.comp), 182);
  assert.equal(G.comp[0], 0);
  assert.equal(G.comp[19 * MW], 1);
  assert.equal(G.comp[12], 0);
  assert.equal(G.comp[5 * MW + 12], 1);
});

test('a stair joins the plateau: all dry cells and the fords walk', () => {
  const G = hand_region();
  region_cliffs(G);
  G.edge[2 * (9 * MW + 4) + 1] = EDGE_RAMP;
  region_comp(G);
  assert.equal(count(G.comp), 302);
  assert.equal(G.comp[0], 1);
});

test('where the largest part has no cliff base for a gate, the largest part that has one is taken', () => {
  const G = land_region_new();
  for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) G.level[y * MW + x] = 1;
  for (let x = 3; x <= 9; x++) G.land[6 * MW + x] = L_WATER;
  G.land[5 * MW + 3] = L_WATER;
  G.land[5 * MW + 9] = L_WATER;
  region_cliffs(G);
  region_comp(G);
  assert.equal(count(G.comp), 5);
  assert.equal(G.comp[5 * MW + 6], 1);
  assert.equal(G.comp[10 * MW + 3], 0);
});
