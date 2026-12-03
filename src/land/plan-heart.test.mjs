// The plan's heart (plan-heart.mjs): a cell of a meadow has one heart, a bed on grass, with its candidates counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { cands_new } from './plan-heart.mjs';
import { ROLE_HEART, STK_BED } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('a candidate list is empty when made', () => {
  const C = cands_new(10);
  assert.equal(C.n, 0);
  assert.equal(C.sx.length, 10);
  assert.equal(C.s0, -1);
});

test('the heart of a meadow cell is one bed with candidates', () => {
  const P = land_plan(F.C, 21, 20);
  let hearts = 0;
  for (let i = 0; i < P.ns; i++) {
    if (P.role[i] !== ROLE_HEART) continue;
    hearts++;
    assert.equal(P.kind[i], STK_BED);
    assert.ok(P.cands[i] > 0);
  }
  assert.equal(hearts, 1);
});
