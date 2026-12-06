// The plan's frame (plan-frame.mjs): the cell and its apron as tables, and the walking ground of a real cell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { PN } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('the frame of a cell starts one tile before it', () => {
  const P = land_plan(F.C, 21, 20);
  assert.equal(P.x0 % 24, 23);
  assert.equal(P.x0, 503);
});

test('the grass and the cliff are 0 or 1 and some tiles are grass', () => {
  const P = land_plan(F.C, 21, 20);
  let grass = 0;
  for (let k = 0; k < PN; k++) {
    assert.ok(P.grass[k] <= 1 && P.cliff[k] <= 1 && P.solid[k] <= 1);
    grass += P.grass[k];
  }
  assert.ok(grass > 0);
});
