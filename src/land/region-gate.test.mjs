import test from 'node:test';
import assert from 'node:assert/strict';
import { region_gate } from './region-gate.mjs';
import { region_cliffs } from './region-edges.mjs';
import { region_comp } from './region-comp.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';
import { EDGE_RAMP, cell_dist } from './edge.mjs';
import { L_ROCK, L_WATER } from './realm-level-k.mjs';

function stairs_region() {
  const G = hand_region();
  region_cliffs(G);
  G.edge[2 * (9 * MW + 4) + 1] = EDGE_RAMP;
  region_comp(G);
  return G;
}

test('the gate stands under a cliff that carries no stair, in the walkable part and off the border', () => {
  const G = stairs_region();
  assert.equal(region_gate(G, 4321), true);
  assert.equal(((G.gate / MW) | 0), 10);
  assert.ok(G.gate % MW >= 2 && G.gate % MW <= 11);
  assert.notEqual(G.gate, 10 * MW + 4);
  assert.equal(G.mouth, G.gate - MW);
  assert.equal(G.land[G.gate], L_ROCK);
});

test('the deep stone is five or more places from the gate and on rock', () => {
  const G = stairs_region();
  region_gate(G, 4321);
  assert.ok(G.deep >= 0);
  assert.ok(cell_dist(G.deep, G.gate) >= 5);
  assert.equal(G.comp[G.deep], 1);
});

test('the same seed gives the same pieces; another gives others', () => {
  const a = stairs_region();
  const b = stairs_region();
  const c = stairs_region();
  region_gate(a, 4321);
  region_gate(b, 4321);
  region_gate(c, 9876);
  assert.equal(a.gate, b.gate);
  assert.equal(a.deep, b.deep);
  assert.deepEqual(a.land, b.land);
  assert.ok(a.gate !== c.gate || a.deep !== c.deep || a.land.some((v, i) => v !== c.land[i]));
});

test('a region with no cliff base has no gate and nothing else is placed', () => {
  const G = hand_region();
  G.level.fill(0);
  region_cliffs(G);
  region_comp(G);
  assert.equal(region_gate(G, 1), false);
  assert.equal(G.gate, -1);
  assert.equal(G.deep, -1);
});

test('the swim gate: a walkable cell beside water within one of the island', () => {
  const G = stairs_region();
  for (let y = 12; y <= 14; y++) for (let x = 5; x <= 7; x++) G.land[y * MW + x] = L_WATER;
  G.land[13 * MW + 6] = 0;
  G.island[13 * MW + 6] = 1;
  region_comp(G);
  region_gate(G, 55);
  assert.ok(G.swim >= 0);
  assert.ok(G.swim_dir >= 0);
});
