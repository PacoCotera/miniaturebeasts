import test from 'node:test';
import assert from 'node:assert/strict';
import { sector_counts, sector_classes } from './sector-ground.mjs';
import { land_sector_new } from './sector-lines.mjs';
import { cell_key, cache_slot } from './levels-field-tile.mjs';
import { SEC_NB, SEC_TILES, SEC_CLASSES, SEC_GRASS, SEC_WATER, SEC_CLASS_MASK } from './sector-k.mjs';
import { SEC_SLOTS } from './ctx-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

// A cell of seed 1's home region (cell 5 of row 3 of the region at slot 2, 2): ground, a pond and trails.
const CELL_X = 2 * 16 + 5;
const CELL_Y = 2 * 20 + 3;

test('the counts of a cell are scaled to the 42 tiles of a block and say the same when asked again from the cache', () => {
  const ctx = fixture();
  const base = sector_counts(ctx, CELL_X, CELL_Y);
  assert.equal(base, cache_slot(cell_key(CELL_X, CELL_Y), SEC_SLOTS) * SEC_NB);
  assert.equal(ctx.sec_tags[base / SEC_NB], cell_key(CELL_X, CELL_Y));
  const first = Uint8Array.from(ctx.sec_cnt.subarray(base * SEC_CLASSES, (base + SEC_NB) * SEC_CLASSES));
  for (let block = 0; block < SEC_NB; block++) {
    let held = 0;
    for (let cls = 0; cls < SEC_CLASSES; cls++) held += first[block * SEC_CLASSES + cls];
    assert.ok(held >= SEC_TILES - SEC_CLASSES && held <= SEC_TILES + SEC_CLASSES, `block ${block} holds ${held}`);
  }
  assert.equal(sector_counts(ctx, CELL_X, CELL_Y), base);
  assert.deepEqual(ctx.sec_cnt.subarray(base * SEC_CLASSES, (base + SEC_NB) * SEC_CLASSES), first);
});

test('a cell whose key falls in the same slot takes the slot, and the first cell is made again with the same counts', () => {
  const ctx = fixture();
  const base = sector_counts(ctx, CELL_X, CELL_Y);
  const first = Uint8Array.from(ctx.sec_cnt.subarray(base * SEC_CLASSES, (base + SEC_NB) * SEC_CLASSES));
  let other = CELL_X + 1;
  while (cache_slot(cell_key(other, CELL_Y), SEC_SLOTS) !== cache_slot(cell_key(CELL_X, CELL_Y), SEC_SLOTS)) other++;
  assert.equal(sector_counts(ctx, other, CELL_Y), base);
  assert.equal(ctx.sec_tags[base / SEC_NB], cell_key(other, CELL_Y));
  assert.equal(sector_counts(ctx, CELL_X, CELL_Y), base);
  assert.deepEqual(ctx.sec_cnt.subarray(base * SEC_CLASSES, (base + SEC_NB) * SEC_CLASSES), first);
});

test('the classes of a cell with no trail are the majority of the counts: a block with its class at the least tiles, else grass', () => {
  const ctx = fixture();
  const out = land_sector_new();
  sector_classes(ctx, out, CELL_X, CELL_Y);
  const base = sector_counts(ctx, CELL_X, CELL_Y);
  for (let block = 0; block < SEC_NB; block++) {
    const cls = out.cls[block] & SEC_CLASS_MASK;
    assert.ok(cls === SEC_GRASS || ctx.sec_cnt[(base + block) * SEC_CLASSES + cls] > 0);
    if (cls === SEC_WATER) assert.ok(ctx.sec_core[base + block] > 0 || ctx.sec_cnt[(base + block) * SEC_CLASSES + SEC_WATER] >= 27);
  }
});
