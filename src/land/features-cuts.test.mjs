import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cuts } from './features-cuts.mjs';
import { AXIS_Y } from './features-k.mjs';
import { realm, rect, flow, line, at } from './features-fixture.test.mjs';

function ravine_cells(cw, i) {
  return Array.from(cw.rav_cells.subarray(cw.rav_start[i], cw.rav_start[i] + cw.rav_count[i]));
}

// A raised block 6 x 6 from (5, 5).
function block() {
  const J = realm();
  rect(J.level, 5, 5, 10, 10, 1);
  return J;
}

test('a stream that comes out of a south face is a falls, not a ravine', () => {
  const J = block();
  flow(J, line(7, 7, 0, 1, 8), 30);
  const cw = land_cuts(J);
  assert.equal(cw.nrav, 0);
  assert.equal(cw.level[at(7, 10)], 1);
});

test('a stream that comes out of an east side cuts back up its own line while the land is low for its flow', () => {
  const J = block();
  flow(J, line(8, 8, 1, 0, 6), 30);
  const cw = land_cuts(J);
  assert.equal(cw.nrav, 1);
  assert.deepEqual(ravine_cells(cw, 0), [at(8, 8), at(9, 8), at(10, 8)]);
  assert.equal(cw.rav_head[0], at(8, 8));
  assert.equal(cw.rav_mouth[0], at(11, 8));
  assert.equal(cw.rav_flow[0], 30);
  assert.deepEqual([at(8, 8), at(9, 8), at(10, 8)].map((c) => cw.level[c]), [0, 0, 0]);
  assert.equal(cw.level[at(7, 8)], 1);
  assert.equal(J.level[at(8, 8)], 1);
});

test('the cut stops where the raised land is high over the raise line for the flow', () => {
  const J = block();
  flow(J, line(8, 8, 1, 0, 6), 20);
  J.lift[at(9, 8)] = 300;
  const cw = land_cuts(J);
  assert.deepEqual(ravine_cells(cw, 0), [at(10, 8)]);
});

test('a cut that reaches the rim is shortened and counted', () => {
  const J = realm();
  rect(J.level, 1, 5, 4, 9, 1);
  flow(J, line(1, 7, 1, 0, 6), 30);
  const cw = land_cuts(J);
  assert.deepEqual(ravine_cells(cw, 0), [at(2, 7), at(3, 7), at(4, 7)]);
  assert.equal(cw.stats.ravinesShortened, 1);
  assert.equal(cw.stats.ravinesRefused, 0);
});

test('a cut that every length of is refused leaves the land and is counted', () => {
  const J = realm();
  J.level[at(1, 7)] = 1;
  flow(J, line(1, 7, 1, 0, 6), 30);
  const cw = land_cuts(J);
  assert.equal(cw.nrav, 0);
  assert.equal(cw.stats.ravinesRefused, 1);
  assert.equal(cw.level[at(1, 7)], 1);
});

test('a wall across the realm is cut once a slot, where the walk round is 30 steps or more', () => {
  const J = realm();
  rect(J.level, 1, 9, 18, 10, 1);
  for (let c = 0; c < J.slot.length; c++) J.slot[c] = c % 20 >= 10 ? 1 : 0;
  const cw = land_cuts(J);
  assert.equal(cw.ngap, 2);
  assert.deepEqual(Array.from(cw.gap_cells.subarray(0, 4)), [at(2, 9), at(2, 10), at(16, 9), at(16, 10)]);
  assert.equal(cw.gap_mid[1], at(16, 10));
  assert.equal(cw.gap_mid[0], at(2, 10));
  assert.equal(cw.gap_axis[0], AXIS_Y);
  assert.equal(cw.stats.gapsRefused, 1);
  assert.equal(cw.level[at(2, 9)], 0);
  assert.equal(cw.level[at(3, 9)], 1);
});

test('a cut that would leave raised land without a stair is refused as stranding', () => {
  const J = realm();
  rect(J.level, 1, 9, 18, 10, 1);
  J.seat.fill(0);
  const cw = land_cuts(J);
  assert.equal(cw.ngap, 0);
  assert.ok(cw.stats.strandRefused >= 1);
});
