import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { land_features, features_make, features_run } from './features.mjs';
import { grid_make } from './features-grid.mjs';
import { DROP_FALLS, DROP_RAVINE, DROP_NONE } from './features-k.mjs';
import { realm, rect, flow, line, scene, at, RW, RH } from './features-fixture.test.mjs';

function run(J) {
  return land_features({ ...J, cuts: land_cuts(J) });
}

test('a stream that leaves raised land by a south face is a falls', () => {
  const F = run(scene());
  assert.equal(F.nfalls, 1);
  assert.equal(F.fall_stream[0], 0);
  assert.equal(F.fall_lip[0], at(7, 10));
  assert.equal(F.fall_foot[0], at(7, 11));
  assert.equal(F.w.st_drop[0], DROP_FALLS);
  assert.equal(F.w.st_seen[0], 4);
  assert.equal(F.nravines, 0);
});

test('a stream that starts on low ground has no drop and nothing hidden before it', () => {
  const F = run(scene());
  assert.equal(F.w.st_drop[1], DROP_NONE);
  assert.equal(F.w.st_seen[1], 0);
});

test('a stream wholly on raised land has seen all its cells and has no drop', () => {
  const J = realm();
  rect(J.level, 3, 3, 15, 15, 1);
  flow(J, line(5, 8, 1, 0, 6), 30);
  const F = run(J);
  assert.equal(F.w.st_seen[0], 6);
  assert.equal(F.w.st_drop[0], DROP_NONE);
});

test('a ravine whose head is on a stream is a feature and the stream drops by it', () => {
  const J = realm();
  rect(J.level, 5, 5, 10, 10, 1);
  flow(J, line(6, 8, 1, 0, 8), 30);
  J.lift[at(7, 8)] = 300;
  const cuts = land_cuts(J);
  const F = land_features({ ...J, level: cuts.level, cuts });
  assert.equal(F.nravines, 1);
  assert.equal(F.rv_stream[0], 0);
  assert.equal(F.rv_cut[0], 0);
  assert.equal(F.w.st_drop[0], DROP_RAVINE);
  assert.equal(F.stats.ravinesRefused, 0);
});

test('the realm of the scene is counted and nothing passed its size', () => {
  const F = run(scene());
  assert.equal(F.over, 0);
  assert.equal(F.w.nbodies, 3);
  assert.equal(F.nesc, 1);
  assert.equal(F.npasses, 0);
  assert.equal(F.stats.uphillRestarts, 0);
});

test('the cut levels come through: the features read the level as it stands', () => {
  const J = realm();
  rect(J.level, 1, 9, 18, 10, 1);
  for (let c = 0; c < J.slot.length; c++) J.slot[c] = c % 20 >= 10 ? 1 : 0;
  const cuts = land_cuts(J);
  const F = land_features({ ...J, level: cuts.level, cuts });
  assert.equal(F.level[at(2, 9)], 0);
  assert.equal(F.level[at(3, 9)], 1);
  assert.equal(F.stats.gapsRefused, 1);
});

test('a record is reused: the second run starts clean', () => {
  const g = grid_make(RW, RH);
  const F = features_make(g);
  const J = scene();
  features_run(F, { ...J, cuts: land_cuts(J) });
  assert.equal(F.nfalls, 1);
  const E = realm();
  features_run(F, { ...E, cuts: land_cuts(E) });
  assert.equal(F.nfalls, 0);
  assert.equal(F.nlist, 0);
  assert.equal(F.ndest, 0);
  assert.equal(F.w.nstreams, 0);
});
