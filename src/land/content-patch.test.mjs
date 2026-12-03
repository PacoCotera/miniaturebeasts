// A heart's ground patch (content-patch.mjs): inside its room, off the spine, and the same every time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { land_content, land_content_new } from './content.mjs';
import { PATCH_TILES } from './content-k.mjs';
import { PW } from './plan-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);
const out = land_content_new(F.R, F.C.pl.ST);

test('a patch lies on grass, off the spine and 3 tiles in from the frame', () => {
  const P = land_plan(F.C, 21, 20);
  land_content(P, F.C.seed, out);
  assert.ok(out.npatch > 0);
  for (let t = 0; t < out.patch_n[0]; t++) {
    const x = out.patch_tx[t];
    const y = out.patch_ty[t];
    assert.equal(P.spine[y * PW + x], 0);
    assert.equal(P.grass[y * PW + x], 1);
    assert.ok(x >= 3 && y >= 3);
  }
});

test('a patch is the same when made again, and fits its list', () => {
  const P = land_plan(F.C, 21, 20);
  land_content(P, F.C.seed, out);
  const n = out.patch_n[0];
  land_content(P, F.C.seed, out);
  assert.equal(out.patch_n[0], n);
  assert.ok(n > 0 && n <= PATCH_TILES);
});
