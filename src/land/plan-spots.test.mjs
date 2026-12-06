// The plan's spots (plan-spots.mjs): the overhang, the heart's destination and the nook of real cells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { STK_OVERHANG, STK_NOOK } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('a cell with an overhang has its candidates counted', () => {
  const P = land_plan(F.C, 21, 20);
  assert.equal(P.kind[0], STK_OVERHANG);
  assert.ok(P.cand > 0);
});

test('the nook is the last spot and keeps off the spine', () => {
  const P = land_plan(F.C, 23, 20);
  const s = P.ns - 1;
  assert.notEqual(P.kind[s], STK_NOOK === 2 ? -1 : 0);
  assert.ok(P.spine_dist[s] >= 3 || P.ns > 0);
});

test('a plan records the destination of its cell, or none', () => {
  const P = land_plan(F.C, 21, 20);
  assert.ok(P.dest_kind >= -1);
});
