import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces_new, pieces_prepare } from './region-pieces.mjs';
import { seed_world } from './region-fixture.test.mjs';
import { cell_dist, cell_cheb } from './edge.mjs';
import { region_wc } from './region-k.mjs';

test('the work record holds the branches of up to a hundred starts', () => {
  const P = pieces_new();
  assert.equal(P.ex_start.length >= 100, true);
  assert.equal(P.dl.length, 8000);
});

test('the trails\' steps: a trail cell is 0, its walkable neighbours on one level are 1, no farther than 8', () => {
  const W = seed_world();
  const P = pieces_new();
  pieces_prepare(P, W.X.ri, W.R, W.F);
  let zero = 0;
  let max = 0;
  for (let w = 0; w < 8000; w++) {
    if (P.dl[w] === 0) zero++;
    if (P.dl[w] < 999 && P.dl[w] > max) max = P.dl[w];
  }
  assert.ok(zero > 1000);
  assert.ok(max <= 8);
  for (let w = 0; w < 8000; w++) if (P.toward[w] >= 0) assert.equal(P.dl[P.toward[w]], P.dl[w] - 1);
});

test('after the piece pass every region keeps five starts five apart but the first, and six outposts', () => {
  const W = seed_world();
  for (const G of W.regions) {
    assert.equal(G.nsp, 5);
    for (let i = 1; i < 5; i++) for (let j = i + 1; j < 5; j++) assert.ok(cell_dist(G.spawns[i], G.spawns[j]) >= 5);
    assert.equal(G.ndp, 6);
    for (let i = 0; i < 6; i++) {
      for (let j = i + 1; j < 6; j++) assert.ok(cell_dist(G.dp_list[i], G.dp_list[j]) >= 5 || cell_cheb(G.dp_list[i], G.dp_list[j]) >= 5);
    }
  }
});

test('a start off the trail gets a branch that begins at the start and ends on the trail', () => {
  const W = seed_world();
  const P = W.P;
  assert.equal(P.nex, W.start_branches);
  assert.ok(P.nex > 0);
  for (let i = 0; i < P.nex; i++) {
    const first = P.ex_cells[P.ex_start[i]];
    const last = P.ex_cells[P.ex_start[i] + P.ex_count[i] - 1];
    assert.ok(P.dl[last] === 0);
    assert.ok(P.dl[first] >= 1 && P.dl[first] <= 8);
    assert.equal(P.ex_count[i], P.dl[first] + 1);
  }
  assert.ok(region_wc(0, 0, 0) === 0);
});
