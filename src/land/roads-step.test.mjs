import test from 'node:test';
import assert from 'node:assert/strict';
import { road_step, cross_ok, ok_path } from './roads-step.mjs';
import { edge_slot } from './roads-graph.mjs';
import { P } from './roads-k.mjs';
import { record, fixture, at, probe_pred } from './roads-fixture.test.mjs';

test('a step onto open meadow costs the base, the shore rings, the slope and the wander', () => {
  const R = record();
  R.wander[at(5, 10)] = 2;
  assert.equal(road_step(R, at(5, 9), at(5, 10)), P.BASE + P.SHORE + 2);
  R.e[at(5, 10)] = 30;
  assert.equal(road_step(R, at(5, 9), at(5, 10)), P.BASE + P.SHORE + 2 + 5);
  R.e[at(5, 10)] = 1000;
  assert.equal(road_step(R, at(5, 9), at(5, 10)), P.BASE + P.SHORE + 2 + P.SLOPE_MAX);
});

test('water is not stepped on, a ford costs FORD and a bridge cell BRIDGE, entered straight only', () => {
  const R = record();
  assert.equal(road_step(R, at(6, 5), at(7, 5)), -1);
  R.ford[at(7, 5)] = 1;
  R.walk[at(7, 5)] = 1;
  assert.equal(road_step(R, at(6, 5), at(7, 5)), P.BASE + P.FORD + P.SHORE);
  R.baxis[at(8, 5)] = 1;
  assert.equal(road_step(R, at(7, 5), at(8, 5)), P.BASE + P.BRIDGE + P.SHORE);
  R.baxis[at(8, 6)] = 2;
  assert.equal(road_step(R, at(8, 5), at(8, 6)), -1);
});

test('a level changes only down a stair, and a stair costs STAIR', () => {
  const R = record();
  assert.equal(road_step(R, at(3, 9), at(3, 8)), P.BASE + P.RAISED + P.SHORE + P.STAIR);
  assert.equal(road_step(R, at(3, 8), at(3, 9)), P.BASE + P.SHORE + P.STAIR);
  assert.equal(road_step(R, at(2, 9), at(2, 8)), -1);
  assert.equal(road_step(R, at(5, 6), at(4, 6)), -1);
});

test('a closed edge is shut in both directions', () => {
  const R = record();
  R.blocked[edge_slot(at(5, 9), at(5, 10))] = 1;
  R.nblocked = 1;
  assert.equal(road_step(R, at(5, 9), at(5, 10)), -1);
  assert.equal(road_step(R, at(5, 10), at(5, 9)), -1);
});

test('the edge probe is asked once an edge, and not about fords, bridges, levels or water', () => {
  const rec = { asked: 0, pred: (a, b) => a !== at(5, 9) };
  const R = record(fixture(), { edge_fn: probe_pred, edge_rec: rec, bank_fn: null, bank_rec: null });
  assert.equal(cross_ok(R, at(5, 9), at(5, 10)), false);
  assert.equal(cross_ok(R, at(5, 10), at(5, 9)), false);
  assert.equal(rec.asked, 1);
  assert.equal(R.nprobed, 1);
  assert.equal(cross_ok(R, at(5, 10), at(5, 11)), true);
  assert.equal(cross_ok(R, at(3, 8), at(3, 9)), true);
  assert.equal(rec.asked, 2);
});

test('a path is ok while every edge of it passes, and stops at the first that does not', () => {
  const rec = { asked: 0, pred: (a) => a !== at(5, 11) };
  const R = record(fixture(), { edge_fn: probe_pred, edge_rec: rec, bank_fn: null, bank_rec: null });
  const cells = Int32Array.from([at(5, 9), at(5, 10), at(5, 11), at(5, 12), at(5, 13)]);
  assert.equal(ok_path(R, cells, 0, 2), true);
  assert.equal(ok_path(R, cells, 0, 5), false);
  assert.equal(rec.asked, 3);
});
