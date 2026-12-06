import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { land_features } from './features.mjs';
import { EDGE_S, EDGE_N } from './features-k.mjs';
import { realm, rect, flow, line, at } from './features-fixture.test.mjs';

function run(J) {
  return land_features({ ...J, cuts: land_cuts(J) });
}

function block() {
  const J = realm();
  rect(J.level, 5, 5, 10, 10, 1);
  return J;
}

function faces(F, e) {
  return Array.from(F.es_faces.subarray(F.es_face_start[e], F.es_face_start[e] + F.es_south[e]));
}

test('the contour of a raised block is one loop of 24 edges on the cell corners', () => {
  const F = run(block());
  assert.equal(F.nedges, 24);
  assert.equal(F.nloops, 1);
  assert.equal(F.lp_count[0], 24);
  const kinds = Array.from(F.e_kind.subarray(0, 24));
  assert.equal(kinds.filter((k) => k === EDGE_S).length, 6);
  assert.equal(kinds.filter((k) => k === EDGE_N).length, 6);
});

test('the stretch of a loop with no back rim and six south faces is an escarpment', () => {
  const F = run(block());
  assert.equal(F.nesc, 1);
  assert.equal(F.es_south[0], 6);
  assert.equal(F.es_edge_count[0], 18);
  assert.deepEqual(faces(F, 0).sort((a, b) => a - b), line(5, 10, 1, 0, 6));
  assert.equal(F.face_esc[at(8, 10)], 0);
  assert.equal(F.face_esc[at(8, 9)], -1);
});

test('three south faces are too few for an escarpment', () => {
  const J = realm();
  rect(J.level, 5, 5, 7, 10, 1);
  assert.equal(run(J).nesc, 0);
});

test('an escarpment holds the stairs on its faces and the feet of the falls over them', () => {
  const J = block();
  J.stair[at(7, 10)] = 1;
  J.stair[at(7, 7)] = 1;
  flow(J, line(7, 7, 0, 1, 8), 30);
  const F = run(J);
  assert.deepEqual(Array.from(F.es_stairs.subarray(0, F.es_stair_count[0])), [at(7, 10)]);
  assert.deepEqual(Array.from(F.es_falls.subarray(0, F.es_fall_count[0])), [at(7, 11)]);
});

test('a lowered cell makes a loop of its own', () => {
  const J = block();
  J.level[at(7, 7)] = 0;
  const F = land_features({ ...J, cuts: land_cuts(realm()) });
  assert.equal(F.nloops, 2);
});
