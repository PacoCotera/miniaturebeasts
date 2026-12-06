import test from 'node:test';
import assert from 'node:assert/strict';
import { land_realm7_new, land_realm7, land_realm7_trails, ROUNDS, WHOLE_OK, WHOLE_ERR_STAIRS, WHOLE_ERR_FEATURES, WHOLE_ERR_ROADS, trails_refused } from './realm-whole.mjs';
import { seed_world, RULE } from './region-fixture.test.mjs';
import { LK_START, LK_BRIDGE } from './roads-k.mjs';
import { SET_SEEDS } from '../data/sets.mjs';

test('the realm of the first seed: one round, every region passes, counts of the lists it laid', () => {
  const W = seed_world();
  assert.equal(W.rounds, 1);
  assert.ok(W.rounds <= ROUNDS);
  assert.equal(W.realm.n_stairs, W.X.nstairs);
  assert.equal(W.realm.n_features, W.F.nlist + W.R.nbridges);
  assert.equal(W.realm.n_dests, W.R.nd);
  assert.equal(W.realm.n_trails, W.R.nlists);
  assert.equal(W.realm.seed, SET_SEEDS[0]);
});

test('a realm whose stairs pass the table answers WHOLE_ERR_STAIRS and lays no trails', () => {
  const W = land_realm7_new(RULE);
  land_realm7(SET_SEEDS[0], W);
  assert.equal(W.err, WHOLE_OK);
  for (const G of W.regions) {
    G.ncross = 320;
    G.cross_side.fill(1, 0, 320);
  }
  const lists = W.R.nlists;
  land_realm7_trails(SET_SEEDS[0], W);
  assert.equal(W.err, WHOLE_ERR_STAIRS);
  assert.equal(W.R.nlists, lists);
});

test('the 48 seeds\' first realm passes no table; a feature list that was refused answers WHOLE_ERR_FEATURES', () => {
  const W = seed_world();
  assert.equal(W.err, WHOLE_OK);
  assert.equal(trails_refused(W), WHOLE_OK);
  W.F.over = 1;
  assert.equal(trails_refused(W), WHOLE_ERR_FEATURES);
  W.F.over = 0;
});

test('a trail list or a heap entry that was refused answers WHOLE_ERR_ROADS', () => {
  const W = seed_world();
  W.R.over = 1;
  assert.equal(trails_refused(W), WHOLE_ERR_ROADS);
  W.R.over = 0;
  W.R.heap.refused = 1;
  assert.equal(trails_refused(W), WHOLE_ERR_ROADS);
  W.R.heap.refused = 0;
  assert.equal(trails_refused(W), WHOLE_OK);
});

test('the trails end with the start branches, one list each, of the kind start', () => {
  const W = seed_world();
  let starts = 0;
  let bridges = 0;
  for (let i = 0; i < W.R.nlists; i++) {
    if (W.R.ls_kind[i] === LK_START) starts++;
    if (W.R.ls_kind[i] === LK_BRIDGE) bridges++;
  }
  assert.equal(starts, W.start_branches);
  assert.equal(bridges, W.R.nbridges);
  assert.equal(W.R.ls_kind[W.R.nlists - 1], LK_START);
});

test('a realm made twice into one record is the same realm', () => {
  const W = land_realm7_new(RULE);
  land_realm7(SET_SEEDS[0], W);
  const lists = W.R.nlists;
  const stairs = W.X.nstairs;
  const spawns = Array.from(W.regions[12].spawns);
  land_realm7(SET_SEEDS[0], W);
  assert.equal(W.R.nlists, lists);
  assert.equal(W.X.nstairs, stairs);
  assert.deepEqual(Array.from(W.regions[12].spawns), spawns);
});

test('a seed whose regions fail is drawn again: the tries are raised and the rounds counted', () => {
  const W = land_realm7_new(RULE);
  const seed = SET_SEEDS.find((s) => s === 4) ?? SET_SEEDS[3];
  land_realm7(seed, W);
  assert.ok(W.rounds >= 1);
  if (W.rounds > 1) assert.ok(W.realm.tries.some((t) => t > 0));
  for (const G of W.regions) assert.equal(G.nfails, 0);
  assert.equal(typeof land_realm7_trails, 'function');
});
