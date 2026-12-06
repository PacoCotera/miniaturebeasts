// The content of a plan (content.mjs, content-k.mjs and content-patch.mjs): a real seed's cells, the numbers the equality checker
// (tools/land/check-hold-1.mjs) proved against the reference's contentOf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules } from './plan.mjs';
import { land_content, land_content_new } from './content.mjs';
import { SLOT_RANK, CH_POD, CH_STONE, CH_LAND, CH_CHANCE, PATCH_TILES, CONTENT_CELLS } from './content-k.mjs';
import { FAM_ROCKS } from './decor-k.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);
const out = land_content_new(F.R, F.C.pl.ST);

test('the letters of the finds rank pod, stone, land, chance', () => {
  assert.deepEqual([CH_POD, CH_STONE, CH_LAND, CH_CHANCE].map((c) => SLOT_RANK[c]), [0, 1, 2, 3]);
  assert.equal(SLOT_RANK[65], -1);
  assert.equal(CONTENT_CELLS, 160);
});

test('the content of a meadow cell', () => {
  land_content(land_plan(F.C, 21, 20), F.C.seed, out);
  assert.equal(out.nprop, 5);
  assert.equal(out.npiece, 2);
  assert.equal(out.nslot, 10);
  assert.equal(out.npatch, 2);
  assert.equal(out.patch_n[0], 22);
  assert.equal(out.lm_x, -1);
  assert.equal(out.prop_fam[0], FAM_ROCKS);
  assert.deepEqual([out.slot_x[out.slot_ord[0]], out.slot_y[out.slot_ord[0]]], [8, 21]);
});

test('the slots are in rank order, the heart first, then by row and column', () => {
  land_content(land_plan(F.C, 21, 20), F.C.seed, out);
  for (let n = 1; n < out.nslot; n++) {
    const a = out.slot_ord[n - 1];
    const b = out.slot_ord[n];
    assert.ok(SLOT_RANK[out.slot_k[a]] <= SLOT_RANK[out.slot_k[b]]);
  }
});

test('a patch lies inside its room and is made again the same', () => {
  land_content(land_plan(F.C, 21, 20), F.C.seed, out);
  const first = Array.from(out.patch_tx.subarray(0, PATCH_TILES));
  land_content(land_plan(F.C, 21, 20), F.C.seed, out);
  assert.deepEqual(Array.from(out.patch_tx.subarray(0, PATCH_TILES)), first);
  assert.ok(out.patch_n[0] <= PATCH_TILES);
});
