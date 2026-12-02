import test from 'node:test';
import assert from 'node:assert/strict';
import { grid_make } from './features-grid.mjs';
import { water_make, water_run } from './features-water.mjs';
import { KIND_RIVER, KIND_LAKE, KIND_POND, MOUTH_END, MOUTH_BODY } from './features-k.mjs';
import { realm, rect, flow, line, at, WATER, RW, RH } from './features-fixture.test.mjs';

// A river down column 12 (cells 1 to 18, the rim rows are coast), a 3 x 3 lake and a 2 x 2 pond, a ford on the river.
function lands() {
  const J = realm();
  rect(J.land, 12, 0, 12, 19, WATER);
  rect(J.wkind, 12, 0, 12, 19, 1);
  rect(J.land, 3, 3, 5, 5, WATER);
  rect(J.land, 15, 15, 16, 16, WATER);
  J.ford[at(12, 10)] = 1;
  return J;
}

function run(J, level = J.level) {
  const w = water_make(grid_make(RW, RH));
  water_run(w, J, level);
  return w;
}

test('bodies are found in order with their kinds, cells and fords, off the coast ring', () => {
  const w = run(lands());
  assert.equal(w.nbodies, 3);
  assert.deepEqual(Array.from(w.body_kind.subarray(0, 3)), [KIND_RIVER, KIND_LAKE, KIND_POND]);
  assert.deepEqual(Array.from(w.body_count.subarray(0, 3)), [18, 9, 4]);
  assert.equal(w.body_cells[w.body_start[0]], at(12, 1));
  assert.equal(w.body[at(12, 0)], -1);
  assert.equal(w.body[at(4, 4)], 1);
  assert.deepEqual(Array.from(w.ford_cells.subarray(w.ford_start[0], w.ford_start[0] + w.ford_count[0])), [at(12, 10)]);
  assert.equal(w.ford_count[1], 0);
});

test('a stream follows the flow down to the river and ends there', () => {
  const J = lands();
  flow(J, line(18, 6, -1, 0, 6), 30, at(12, 6));
  const w = run(J);
  assert.equal(w.nstreams, 1);
  assert.equal(w.st_count[0], 6);
  assert.equal(w.st_cells[w.st_start[0]], at(18, 6));
  assert.equal(w.st_mouth_kind[0], MOUTH_BODY + KIND_RIVER);
  assert.equal(w.st_mouth_c[0], at(12, 6));
  assert.equal(w.st_mouth_ref[0], 0);
  assert.equal(w.sid[at(15, 6)], 0);
  assert.equal(w.sid[at(12, 6)], -1);
});

test('a stream shorter than STREAM_MIN cells is dropped', () => {
  const J = realm();
  flow(J, line(5, 5, 1, 0, 3), 30);
  assert.equal(run(J).nstreams, 0);
});

test('a flow that climbs a level starts the stream again above it', () => {
  const J = lands();
  flow(J, line(18, 6, -1, 0, 6), 30, at(12, 6));
  const level = new Uint8Array(J.level);
  level[at(15, 6)] = 1;
  const w = run(J, level);
  assert.equal(w.uphill, 1);
  assert.equal(w.nstreams, 0);
});

test('a lake lets out one stream: the one with the most flow stays, the other starts a cell on', () => {
  const J = realm();
  rect(J.land, 3, 3, 5, 5, WATER);
  flow(J, line(6, 4, 1, 0, 7), 40);
  flow(J, line(4, 6, 0, 1, 7), 30);
  const w = run(J);
  assert.equal(w.nstreams, 2);
  assert.equal(w.st_cells[w.st_start[0]], at(6, 4));
  assert.equal(w.st_count[0], 7);
  assert.equal(w.st_cells[w.st_start[1]], at(4, 7));
  assert.equal(w.st_count[1], 6);
  assert.equal(w.st_mouth_kind[1], MOUTH_END);
  assert.equal(w.st_mouth_c[1], -1);
});

test('a stream that meets a stream already made ends on it', () => {
  const J = realm();
  flow(J, line(5, 10, 1, 0, 6), 50);
  flow(J, line(8, 5, 0, 1, 5), 25, at(8, 10));
  const w = run(J);
  assert.equal(w.nstreams, 2);
  assert.equal(w.st_cells[w.st_start[0]], at(5, 10));
  assert.equal(w.st_mouth_kind[1], 6);
  assert.equal(w.st_mouth_ref[1], 0);
});
