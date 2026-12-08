// Unit test of the converter's part for his own marks (save format 42): the old save has none. Its `regions[].map.pins` are the game's own
// warnings from a refused step, a place and a kind with no tile and no shape, so they are counted and no mark is made of them.
// Run: node --test src/convert/convert_marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';

const NOW = Date.UTC(2026, 11, 1);

test('an old save\'s pins make no mark of his own', () => {
  const old = fix_v10_afoot();
  old.regions[0].map.pins = [{ c: 154, k: 'bank' }, { c: 155, k: 'water' }];
  const out = save_convert(old, NOW);
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.mark_count, 0);
  assert.ok(out.record.mark_cell.every((cell) => cell === -1));
  assert.ok(out.dropped.every((row) => row.listed === 1), 'a field with no row in dropped.mjs');
});
