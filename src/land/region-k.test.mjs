import test from 'node:test';
import assert from 'node:assert/strict';
import { NC, NE, FAIL_WORDS, BK_WORDS, LAND_SHAPE_MASK, FAIL_WALK, FAIL_WAYS, FAIL_STEP, region_wc, cell_inner } from './region-k.mjs';

test('sizes, the words of the fail codes, the mask of the shape fails', () => {
  assert.equal(NC, 320);
  assert.equal(NE, 640);
  assert.equal(FAIL_WORDS.length, 12);
  assert.deepEqual(BK_WORDS, ['mapend', 'cliff', 'open']);
  assert.ok((LAND_SHAPE_MASK >> FAIL_WALK) & 1);
  assert.ok((LAND_SHAPE_MASK >> FAIL_WAYS) & 1);
  assert.equal((LAND_SHAPE_MASK >> FAIL_STEP) & 1, 0);
});

test('a region cell is a realm cell at its slot; inner cells are off the border', () => {
  assert.equal(region_wc(0, 0, 0), 0);
  assert.equal(region_wc(1, 0, 0), 16);
  assert.equal(region_wc(0, 1, 16), 1680);
  assert.equal(cell_inner(0), false);
  assert.equal(cell_inner(17), true);
  assert.equal(cell_inner(15 + 16 * 3), false);
});
