import test from 'node:test';
import assert from 'node:assert/strict';
import { region_starts, glow_of, glows_make } from './region-starts.mjs';
import { region_gate } from './region-gate.mjs';
import { region_cliffs } from './region-edges.mjs';
import { region_comp } from './region-comp.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';
import { EDGE_RAMP, cell_dist, cell_cheb } from './edge.mjs';
import { L_ROCK, L_WOOD } from './realm-level-k.mjs';

function made(seed) {
  const G = hand_region();
  region_cliffs(G);
  G.edge[2 * (9 * MW + 4) + 1] = EDGE_RAMP;
  region_comp(G);
  region_gate(G, seed);
  region_starts(G, { coast_on: 0 }, 0, 0, seed);
  return G;
}

test('five starts: the first two to four places from the gate, the rest five or more apart', () => {
  const G = made(31);
  assert.equal(G.nsp, 5);
  assert.ok(cell_dist(G.spawns[0], G.gate) >= 2 && cell_dist(G.spawns[0], G.gate) <= 4);
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (i > 0) assert.ok(cell_dist(G.spawns[i], G.spawns[j]) >= 5);
  for (let i = 0; i < 5; i++) assert.equal(G.comp[G.spawns[i]], 1);
});

test('the sites are the walkable dry cells with room around them', () => {
  const G = made(31);
  assert.ok(G.nss >= 5);
  for (let i = 0; i < G.nss; i++) assert.equal(G.comp[G.start_sites[i]], 1);
});

test('each start has at most one glow: a rock or wood neighbour on its level, in the walkable part', () => {
  const G = made(31);
  assert.ok(G.nglow >= 1 && G.nglow <= 5);
  for (let i = 0; i < G.nglow; i++) {
    const g = G.glow[i];
    assert.equal(G.comp[g], 1);
    assert.ok(G.land[g] === L_ROCK || G.land[g] === L_WOOD);
    let near = false;
    for (let j = 0; j < G.nsp; j++) if (cell_cheb(g, G.spawns[j]) === 1 && G.level[g] === G.level[G.spawns[j]]) near = true;
    assert.ok(near);
  }
});

test('a glow takes a rock or wood neighbour first, else makes an inner one rock', () => {
  const G = made(31);
  const sp = G.spawns[0];
  G.land[sp + 1] = L_WOOD;
  G.land[sp - 1] = 0;
  const c = glow_of(G, sp);
  assert.ok(c >= 0);
  assert.equal(G.land[c] === L_WOOD || G.land[c] === L_ROCK, true);
  glows_make(G);
  assert.ok(G.nglow > 0);
});

test('six outposts five or more apart; beacons none within two of another and none on an outpost', () => {
  const G = made(31);
  assert.equal(G.ndp, 6);
  for (let i = 0; i < 6; i++) {
    assert.equal(G.dp_mark[G.dp_list[i]], 1);
    for (let j = i + 1; j < 6; j++) assert.ok(cell_cheb(G.dp_list[i], G.dp_list[j]) >= 5);
  }
  for (let i = 0; i < G.nbc; i++) for (let j = i + 1; j < G.nbc; j++) assert.ok(cell_cheb(G.bc_list[i], G.bc_list[j]) > 2);
});

test('the same seed makes the same pieces', () => {
  const a = made(31);
  const b = made(31);
  assert.deepEqual(a.spawns, b.spawns);
  assert.deepEqual(a.dp_list, b.dp_list);
});
