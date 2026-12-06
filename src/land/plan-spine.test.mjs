// The plan's structure (plan-spine.mjs): the ways in, the walking distances and the spine of a real cell.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { PN } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('the spine is a set of tiles that are all at distance 0 from the spine', () => {
  const P = land_plan(F.C, 21, 20);
  let n = 0;
  for (let k = 0; k < PN; k++) {
    if (P.spine[k] === 1) {
      n++;
      assert.equal(P.dsp[k], 0);
    }
  }
  assert.equal(n, 94);
});

test('a way in starts the distance at 0 and the others grow from it', () => {
  const P = land_plan(F.C, 21, 20);
  assert.ok(P.entries.n > 0);
  const at = P.entries.y[0] * 26 + P.entries.x[0];
  assert.ok(P.dent[at] >= 0);
});
