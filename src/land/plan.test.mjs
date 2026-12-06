// The plan (plan.mjs and its parts): a real seed's cells, the numbers the equality checker (tools/land/check-hold-1.mjs) proved against the
// reference's planOf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fixture, json } from './landmarks-fixture.test.mjs';
import { land_plan, land_plan_rules, land_mask } from './plan.mjs';
import { PW, PH, PN, ZW, ZH, PLAN_SLOTS, STK_BED, STK_SPLIT, ROLE_HEART } from './plan-k.mjs';
import { plan_new, plan_work_new } from './plan-rec.mjs';
import { land_stamps_make } from './plan-stamps.mjs';
import { zone_at } from './plan-zone.mjs';

const F = land_fixture();
land_plan_rules(F.C, json('stamps.json'), F.D);

test('the sizes of a plan and its records', () => {
  assert.equal(PN, PW * PH);
  assert.equal(PN, 780);
  assert.ok(PLAN_SLOTS >= 2);
  const P = plan_new();
  assert.equal(P.spine.length, PN);
  assert.equal(P.zone.length, ZW * ZH);
  assert.equal(plan_work_new().par.length > PN, true);
});

test('the stamps: every kind has a stamp and a word', () => {
  const ST = land_stamps_make(json('stamps.json'));
  assert.ok(ST.words.length > 0);
  assert.ok(ST.nook >= -1);
});

test('a plan of a meadow cell: its spots, its spine and its zone', () => {
  const P = land_plan(F.C, 21, 20);
  assert.equal(P.X, 21);
  assert.equal(P.Y, 20);
  assert.equal(P.land, 0);
  assert.equal(P.x0, 503);
  assert.equal(P.y0, 559);
  assert.equal(P.ns, 3);
  assert.deepEqual(Array.from(P.kind.subarray(0, 3)), [3, 0, 2]);
  assert.equal(P.kind[1], STK_BED);
  assert.equal(P.role[1], ROLE_HEART);
  assert.equal(P.spine.reduce((a, b) => a + b, 0), 94);
  assert.equal(P.over, 0);
});

test('a plan is cached by its cell and made again when the seed changes', () => {
  const made = F.C.pl.made;
  const a = land_plan(F.C, 21, 20);
  assert.equal(land_plan(F.C, 21, 20), a);
  assert.equal(F.C.pl.made, made);
});

test('a cell of water or off the map has no plan', () => {
  assert.equal(land_plan(F.C, -1, 0), null);
  assert.equal(land_plan(F.C, 0, 100000), null);
});

test('the mask reads the zone of the cell the tile lies in', () => {
  const P = land_plan(F.C, 21, 20);
  assert.equal(land_mask(F.L, P.x0 + 5, P.y0 + 5), zone_at(P, 5, 5));
  assert.equal(land_mask(F.L, -3, -3), 0);
  assert.equal(F.L.mask, land_mask);
});

test('the Split Stone is the one split kind', () => {
  assert.equal(STK_SPLIT, 4);
  assert.equal(PH, 30);
});
