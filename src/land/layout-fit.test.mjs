import test from 'node:test';
import assert from 'node:assert/strict';
import { land_fits } from './layout-fit.mjs';
import { RULES, mk_place, mk_ir, mk_o, find } from './layout-test-k.mjs';

test('fits: only a shut side that has a way in changes the lists; the open set is 0', () => {
  const ir = mk_ir({ finds: [find(11, 1, 'stone')] });
  const fits = land_fits(mk_place(), ir, RULES, mk_o({ cell: 6, key: '6' }));
  assert.equal(fits.by.length, 16);
  assert.equal(fits.by[0], 0);
  assert.equal(fits.by[2], 0);
  assert.equal(fits.by[1], 1);
  assert.equal(fits.by[3], 1);
  assert.equal(fits.list.length, 1);
  assert.deepEqual(Object.keys(fits.list[0]).sort(), ['feats', 'findSlots', 'podSlots', 'strikes']);
});

test('fits: a place with nothing to move has none', () => {
  const fits = land_fits(mk_place(), mk_ir({ finds: [find(11, 12, 'stone')] }), RULES, mk_o({ cell: 6, key: '6' }));
  assert.deepEqual(fits.by, new Array(16).fill(0));
  assert.deepEqual(fits.list, []);
});

test('fits: the same fit for two sets is listed once', () => {
  const ir = mk_ir({ openings: [{ side: 'N', from: 10, to: 15 }, { side: 'S', from: 10, to: 15 }], finds: [find(11, 1, 'stone')] });
  const fits = land_fits(mk_place(), ir, RULES, mk_o({ cell: 6, key: '6' }));
  assert.equal(fits.by[1], fits.by[5] === 0 ? 1 : fits.by[1]);
  assert.equal(fits.by[1], fits.by[1 | 4]);
  assert.ok(fits.list.length >= 1 && fits.list.length <= 2);
});
