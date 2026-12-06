import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { land_features } from './features.mjs';
import { DK_FALLS, DK_FORD, DK_STREAM_MOUTH, DK_SPRING, DK_RAVINE_HEAD, HEART_OVERHANG, HEART_HERD, HEART_BED, DROP_RAVINE } from './features-k.mjs';
import { realm, rect, flow, line, scene, at } from './features-fixture.test.mjs';

function run(J) {
  return land_features({ ...J, cuts: land_cuts(J) });
}

function dests(F) {
  const out = [];
  for (let i = 0; i < F.ndest; i++) out.push([F.ds_kind[i], F.ds_c[i], F.ds_feat[i], F.ds_index[i], F.ds_heart[i]]);
  return out;
}

test('the scene has a falls, a ford and a stream mouth, in the order of the kinds', () => {
  const F = run(scene());
  assert.deepEqual(dests(F), [
    [DK_FALLS, at(7, 11), 3, 4, HEART_OVERHANG],
    [DK_FORD, at(12, 10), 0, 9, HEART_HERD],
    [DK_STREAM_MOUTH, at(13, 3), 4, 5, HEART_HERD],
  ]);
  assert.equal(F.stats.destDropped, 0);
});

test('two destinations less than DEST_GAP apart keep the first by kind and cell', () => {
  const J = scene();
  J.ford[at(12, 11)] = 1;
  J.ford[at(12, 13)] = 1;
  const F = run(J);
  const fords = dests(F).filter((d) => d[0] === DK_FORD).map((d) => d[1]);
  assert.deepEqual(fords, [at(12, 10), at(12, 13)]);
  assert.equal(F.stats.destDropped, 1);
});

test('a stream that begins on low ground beside raised land is a spring', () => {
  const J = realm();
  rect(J.level, 5, 5, 10, 10, 1);
  flow(J, line(11, 7, 1, 0, 6), 30);
  const F = run(J);
  assert.deepEqual(dests(F).filter((d) => d[0] === DK_SPRING), [[DK_SPRING, at(11, 7), 0, 0, HEART_BED]]);
});

test('a ravine cut up a stream is a destination at its head when raised land stands on both sides', () => {
  const J = realm();
  rect(J.level, 5, 5, 10, 10, 1);
  flow(J, line(6, 8, 1, 0, 8), 30);
  J.lift[at(7, 8)] = 300;
  const cuts = land_cuts(J);
  const F = land_features({ ...J, level: cuts.level, cuts });
  assert.equal(F.nravines, 1);
  assert.equal(F.w.st_drop[0], DROP_RAVINE);
  assert.deepEqual(dests(F).filter((d) => d[0] === DK_RAVINE_HEAD), [[DK_RAVINE_HEAD, at(8, 8), 0, 2, HEART_OVERHANG]]);
});

test('a long cliff foot with no water gets a spring at its lowest foot cell', () => {
  const J = realm();
  rect(J.level, 4, 5, 13, 10, 1);
  J.E[at(8, 11)] = -5;
  const F = run(J);
  assert.equal(F.ndest, 1);
  assert.deepEqual(dests(F)[0], [DK_SPRING, at(8, 11), 0, 0, HEART_BED]);
  assert.equal(F.ds_foot[0], 1);
  assert.equal(F.stats.springsAtFoot, 1);
});

test('a foot with water coming out within two cells needs no spring', () => {
  const J = realm();
  rect(J.level, 4, 5, 13, 10, 1);
  flow(J, line(8, 7, 0, 1, 8), 30);
  const F = run(J);
  assert.equal(F.stats.springsAtFoot, 0);
});
