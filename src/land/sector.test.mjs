import test from 'node:test';
import assert from 'node:assert/strict';
import { land_sector, land_sector_new, land_sector_region, land_sector_region_new } from './sector.mjs';
import { MW, MH } from './realm-k.mjs';
import { NC } from './region-k.mjs';
import { SEC_NB, SEC_WATER, SEC_CLASS_MASK, SL_TRAIL, SL_STREAM } from './sector-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const HOME_X = 2 * MW;
const HOME_Y = 2 * MH;

// The totals the reference's sectorOf gives for the 320 cells of seed 1's home region (counted from the reference's own module, which the
// port equals on the 48 seeds; the reference is the patched copy of tools/land/ref-open-two.mjs: the Meadows' neighbours changed biome, so
// its trails and marks did, lands-open-two-2).
test('the home region of seed 1: the lines, marks, destinations and ramps the reference counts', () => {
  const ctx = fixture();
  const out = land_sector_new();
  const total = { trails: 0, streams: 0, marks: 0, dests: 0, ramps: 0, raised: 0 };
  const classes = {};
  for (let cell = 0; cell < NC; cell++) {
    land_sector(ctx, HOME_X + (cell % MW), HOME_Y + Math.floor(cell / MW), out);
    for (let line = 0; line < out.nl; line++) {
      if (out.l_kind[line] === SL_TRAIL) total.trails++;
      else if (out.l_kind[line] === SL_STREAM) total.streams++;
    }
    total.marks += out.nm;
    total.dests += out.nd;
    total.ramps += out.nr;
    for (let block = 0; block < SEC_NB; block++) {
      total.raised += out.lv[block];
      classes[out.cls[block]] = (classes[out.cls[block]] || 0) + 1;
    }
    assert.equal(out.over, 0);
  }
  assert.deepEqual(total, { trails: 263, streams: 46, marks: 31, dests: 21, ramps: 4, raised: 1372 });
  assert.deepEqual(classes, { 0: 3545, 1: 304, 2: 6, 3: 805, 5: 460 });
});

test('a water block is low, and a sector is made again the same', () => {
  const ctx = fixture();
  const first = land_sector_new();
  const again = land_sector_new();
  for (let cell = 0; cell < NC; cell += 7) {
    const cell_x = HOME_X + (cell % MW);
    const cell_y = HOME_Y + Math.floor(cell / MW);
    land_sector(ctx, cell_x, cell_y, first);
    land_sector(ctx, cell_x, cell_y, again);
    assert.deepEqual(again.cls, first.cls);
    assert.deepEqual(again.lv, first.lv);
    for (let block = 0; block < SEC_NB; block++) if ((first.cls[block] & SEC_CLASS_MASK) === SEC_WATER) assert.equal(first.lv[block], 0);
  }
});

test('the region record holds each cell\'s blocks and the positions from the region corner', () => {
  const ctx = fixture();
  const region = land_sector_region_new();
  land_sector_region(ctx, 2, 2, region);
  const out = land_sector_new();
  land_sector(ctx, HOME_X + 5, HOME_Y + 3, out);
  const cell = 3 * MW + 5;
  assert.deepEqual(region.cls.subarray(cell * SEC_NB, cell * SEC_NB + SEC_NB), out.cls);
  assert.deepEqual(region.lv.subarray(cell * SEC_NB, cell * SEC_NB + SEC_NB), out.lv);
  assert.equal(region.over, 0);
  assert.equal(region.nl, 309);
  assert.equal(region.nm, 31);
  for (let line = 0; line < region.nl; line++) assert.ok(region.l_pts[line * 6] >= -50 && region.l_pts[line * 6] <= MW * 24 + 50);
});
