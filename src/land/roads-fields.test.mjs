import test from 'node:test';
import assert from 'node:assert/strict';
import { make_wander, make_side, make_belt } from './roads-fields.mjs';
import { P } from './roads-k.mjs';
import { DK_PASS } from './features-k.mjs';
import { record, fixture, at, NR } from './roads-fixture.test.mjs';

test('the wander is 0 to WANDER at every cell', () => {
  const R = record();
  make_wander(R);
  let max = 0;
  for (let c = 0; c < NR; c++) max = Math.max(max, R.wander[c]);
  assert.ok(max <= P.WANDER);
  assert.ok(max > 0);
});

test('a walkable cell beside deep water is a side cell, a cell off the water is not', () => {
  const R = record();
  make_side(R);
  assert.equal(R.side[at(6, 5)], 1);
  assert.equal(R.side[at(9, 5)], 1);
  assert.equal(R.side[at(4, 5)], 0);
  assert.equal(R.side[at(7, 5)], 0);
});

test('the range belt is cleared round a pass', () => {
  const I = fixture();
  I.F.rid.fill(-1);
  for (let y = 5; y <= 12; y++) for (let x = 10; x <= 13; x++) I.F.rid[at(x, y)] = 0;
  I.F.ds_kind[1] = DK_PASS;
  I.F.ds_c[1] = at(12, 6);
  const R = record(I);
  make_belt(R);
  assert.equal(R.belt[at(10, 12)], 1);
  assert.equal(R.belt[at(12, 6)], 0);
  assert.equal(R.belt[at(10, 8)], 0);
  assert.equal(R.belt[at(10, 9)], 1);
});
