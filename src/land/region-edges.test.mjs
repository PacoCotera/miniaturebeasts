import test from 'node:test';
import assert from 'node:assert/strict';
import { region_cliffs, region_edges, find, roots } from './region-edges.mjs';
import { region_bodies } from './region-land.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';
import { EDGE_CLIFF, EDGE_RAMP } from './edge.mjs';
import { CROSS_SOUTH } from './region-k.mjs';

const realm = () => ({ land: new Uint8Array(8000), ford: new Uint8Array(8000) });

test('a cliff stands where two neighbours differ in level: the plateau\'s east and south sides', () => {
  const G = hand_region();
  region_cliffs(G);
  let n = 0;
  for (let i = 0; i < 640; i++) if (G.edge[i] === EDGE_CLIFF) n++;
  assert.equal(n, 10 + 12);
  assert.equal(G.edge[2 * (3 * MW + 11)], EDGE_CLIFF);
  assert.equal(G.edge[2 * (9 * MW + 4) + 1], EDGE_CLIFF);
  assert.equal(G.edge[2 * (9 * MW + 4)], 0);
});

test('the spanning tree joins the plateau and the low ground by one south stair', () => {
  const G = hand_region();
  region_bodies(G);
  region_edges(G, realm(), 0, 0, 1234);
  assert.equal(G.w.Z.n, 2);
  assert.equal(G.zones_joined, 1);
  assert.equal(G.ncross, 1);
  assert.equal(G.cross_side[0], CROSS_SOUTH);
  assert.equal(((G.cross_c[0] / MW) | 0), 9);
  assert.equal(G.edge[2 * G.cross_c[0] + 1], EDGE_RAMP);
});

test('no stair where the water south of the lower cell is open (the seat test)', () => {
  const G = hand_region();
  const r = realm();
  for (let x = 0; x < 80; x++) r.land[11 * 80 + x] = 4;
  region_bodies(G);
  region_edges(G, r, 0, 0, 1234);
  assert.equal(G.ncross, 0);
  assert.equal(G.zones_joined, 0);
});

test('a downs region takes extra stairs, each clear of a stair two edges along its wall', () => {
  const G = hand_region();
  G.biome = 4;
  region_bodies(G);
  region_edges(G, realm(), 0, 0, 1234);
  assert.ok(G.ncross >= 1);
  for (let i = 0; i < G.ncross; i++) {
    for (let j = 0; j < G.ncross; j++) {
      if (i !== j) assert.ok(Math.abs(G.cross_c[i] - G.cross_c[j]) !== 1 || G.cross_side[i] !== G.cross_side[j]);
    }
  }
});

test('union-find roots', () => {
  const up = Int32Array.of(0, 0, 2, 2, 3);
  assert.equal(find(up, 1), 0);
  assert.equal(find(up, 4), 2);
  assert.equal(roots(up, 5), 2);
});
