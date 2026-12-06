// The plan's zone (plan-zone.mjs): 2 on a spot and its tile round it and on the spine, 1 in the quiet ring, 0 free.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { zone_at } from './plan-zone.mjs';
import { ZW, ZH, ZM } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('a spot is marked 2 and its ring at least 1', () => {
  const P = land_plan(F.C, 21, 20);
  for (let i = 0; i < P.ns; i++) {
    assert.equal(zone_at(P, P.x[i], P.y[i]), 2);
    assert.ok(zone_at(P, P.x[i] - 3, P.y[i]) >= 1);
  }
});

test('the zone holds only 0, 1 and 2, and covers the frame and its margin', () => {
  const P = land_plan(F.C, 21, 20);
  assert.equal(P.zone.length, ZW * ZH);
  assert.equal(ZM, 4);
  assert.ok(P.zone.every((v) => v <= 2));
  assert.ok(P.zone.some((v) => v === 0));
});
