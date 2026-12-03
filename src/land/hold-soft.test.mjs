import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { land_soft_new, land_soft } from './hold-soft.mjs';
import { SCREE_CAP, WADE_CAP } from './hold-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { SIDE_UP, SIDE_DOWN } from './edge.mjs';

test('the record is made once and holds no crossing before a cell is asked', () => {
  const SF = land_soft_new();
  assert.equal(SF.nwade, 0);
  assert.equal(SF.nscree, 0);
});

test('a cell has at most the caps of crossings, every scree pair inside the border it crosses', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const SF = S.soft;
  assert.ok(SF.nwade <= WADE_CAP && SF.nscree <= SCREE_CAP);
  for (let i = 0; i < SF.nscree; i++) {
    const len = SF.sc_side[i] === SIDE_UP || SF.sc_side[i] === SIDE_DOWN ? CW : CH;
    assert.ok(SF.sc_s[i] >= 1 && SF.sc_s[i] < len);
  }
});

test('asking again gives the same crossings', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const n = S.soft.nwade;
  const m = S.soft.nscree;
  land_soft(S);
  assert.equal(S.soft.nwade, n);
  assert.equal(S.soft.nscree, m);
});
