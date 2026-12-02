import test from 'node:test';
import assert from 'node:assert/strict';
import { SB, BMIN, BMAX, SITE_W, SITE_UP, NAT_PART, BANK_PART, BANK_FLOOD, REG_W, REG_H, LIM_BIG, LIM_SMALL } from './levels-window-k.mjs';
import { CW, CH } from './levels-k.mjs';

test('the terrace, site and bank numbers are the reference ones', () => {
  assert.deepEqual([SB, BMIN, BMAX, SITE_W, SITE_UP, NAT_PART, BANK_PART, BANK_FLOOD], [20, 4, 7, 6, 4, 200, 200, 12000]);
});

test('a region is 5 x 5 cells wide; the big caches are the reference sizes and the small ones are smaller', () => {
  assert.equal(REG_W % CW, 0);
  assert.equal(REG_H % CH, 0);
  assert.deepEqual([LIM_BIG.cells, LIM_BIG.rf, LIM_BIG.nbw, LIM_BIG.land, LIM_BIG.pkr, LIM_BIG.banks, LIM_BIG.pw], [4000, 3000, 12,
      600, 400, 4000, 4000]);
  for (const k of Object.keys(LIM_BIG)) assert.ok(LIM_SMALL[k] < LIM_BIG[k]);
});
