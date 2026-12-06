// The stamps (plan-stamps.mjs): the parsed baked/land-rules/stamps.json as fixed tables, the pick of a stamp and a cell of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { json } from './landmarks-fixture.test.mjs';
import { land_stamps_make, stamp_pick, stamp_cell } from './plan-stamps.mjs';
import { STK_BED } from './plan-k.mjs';

const ST = land_stamps_make(json('stamps.json'));

test('every stamp has a word, a size and cells', () => {
  assert.equal(ST.words.length, ST.n);
  for (let s = 0; s < ST.n; s++) assert.ok(ST.w[s] > 0 && ST.h[s] > 0);
});

test('a pick is a stamp of the kind and the land, or -1', () => {
  const s = stamp_pick(ST, STK_BED, 0, 0.5);
  assert.ok(s >= 0);
  assert.equal(ST.kind[s], STK_BED);
  assert.equal(stamp_pick(ST, 99, 0, 0.5), -1);
});

test('a mirrored cell is the cell across the stamp', () => {
  const s = stamp_pick(ST, STK_BED, 0, 0);
  const w = ST.w[s];
  assert.equal(stamp_cell(ST, s, 1, 0, 0), stamp_cell(ST, s, 0, w - 1, 0));
});
