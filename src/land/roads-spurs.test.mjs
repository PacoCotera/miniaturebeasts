import test from 'node:test';
import assert from 'node:assert/strict';
import { make_spurs } from './roads-spurs.mjs';
import { list_add } from './roads-lists.mjs';
import { make_side } from './roads-fields.mjs';
import { LK_SPUR, LK_TREE, P, WHY_WATER } from './roads-k.mjs';
import { record, fixture, at } from './roads-fixture.test.mjs';

function straight(R, x0, x1, y) {
  const cells = [];
  for (let x = x0; x <= x1; x++) cells.push(at(x, y));
  list_add(R, Int32Array.from(cells), cells.length, false, LK_TREE);
}

test('a stretch of more than RUN_MAX places with no fork gets a spur, which is a list of its own', () => {
  const R = record();
  make_side(R);
  const L = [];
  for (let x = 9; x <= 14; x++) L.push(at(x, 3));
  for (let y = 4; y <= 12; y++) L.push(at(14, y));
  list_add(R, Int32Array.from(L), L.length, false, LK_TREE);
  make_spurs(R);
  assert.ok(R.stats.spurs >= 1);
  assert.equal(R.ls_kind[R.nlists - 1], LK_SPUR);
  assert.ok(R.ls_count[R.nlists - 1] > 1 && R.ls_count[R.nlists - 1] <= P.SPUR + 1);
  assert.ok(R.nbe >= 1);
  assert.equal(R.nstuck, 0);
});

test('a stretch with no room for a spur is a stuck run, with the reason the land gives', () => {
  const I = fixture();
  for (let y = 1; y <= 18; y++) for (let x = 1; x <= 14; x++) if (x !== 7 && x !== 8 && y !== 10) I.walk[at(x, y)] = 0;
  const R = record(I);
  const L = [];
  for (let x = 1; x <= 14; x++) L.push(at(x, 10));
  list_add(R, Int32Array.from(L), L.length, false, LK_TREE);
  make_spurs(R);
  assert.equal(R.stats.spurs, 0);
  assert.ok(R.nstuck >= 1);
  assert.equal(R.sk_why[0], WHY_WATER);
  assert.equal(R.sk_len[0], L.length);
  assert.equal(R.sk_from[0], at(1, 10));
});

test('a short trail needs no spur', () => {
  const R = record();
  straight(R, 9, 14, 3);
  make_spurs(R);
  assert.equal(R.stats.spurs, 0);
  assert.equal(R.nstuck, 0);
});
