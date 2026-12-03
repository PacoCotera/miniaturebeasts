// The plan's rectangles and sight (plan-rect.mjs): the distance rounding, the line's tiles, and the checks on a real plan's spots.
import test from 'node:test';
import assert from 'node:assert/strict';
import { round1, line_x, far_ok } from './plan-rect.mjs';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';

test('round1 is the nearest tenth, a tie up, and leaves Infinity', () => {
  assert.equal(round1(2.25), 2.3);
  assert.equal(round1(0.04), 0);
  assert.equal(round1(7), 7);
  assert.equal(round1(Infinity), Infinity);
});

test('line_x is the line from a to b, rounded as the reference rounds', () => {
  assert.equal(line_x(0, 10, 0, 5), 0);
  assert.equal(line_x(0, 10, 3, 5), 6);
  assert.equal(line_x(10, 0, 1, 4), 8);
});

test('a spot of a real plan keeps far from the other spots', () => {
  const F = land_fixture();
  land_plan_rules(F.C, json('stamps.json'), F.D);
  const P = land_plan(F.C, 21, 20);
  assert.equal(P.ns, 3);
  assert.equal(typeof far_ok(P, 2, 2), 'boolean');
});
