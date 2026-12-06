import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parts_of, short_parts_of_text, listed_parts, unknown_meaning } from './short-words.mjs';
import { glossary_row } from './check-maint.mjs';

const PAGE = [
  'Whole words: `max`, `day`.',
  '',
  '| Short word | What it stands for | Uses |',
  '| --- | --- | --- |',
  '| `cr` | creature | 3 |',
  '| `zq` | meaning unknown (e.g. `zq_x`) | 1 |',
].join('\n');

test('a name splits at underscores, digits and case steps; a run of capitals is one part', () => {
  assert.deepEqual(parts_of('pawnStep'), ['pawn', 'step']);
  assert.deepEqual(parts_of('cr_sp2_x'), ['cr', 'sp', 'x']);
  assert.deepEqual(parts_of('LVGL_bind'), ['lvgl', 'bind']);
});

test('only two- and three-letter parts are short words', () => {
  const found = short_parts_of_text('const cr_x = 1; const creature_value = cr_x + max_value;');
  assert.deepEqual([...found.keys()].sort(), ['cr', 'max']);
});

test('a name with a short part the page does not list fails the row; a listed one passes', () => {
  assert.equal(glossary_row(short_parts_of_text('const cr_max = 1;'), PAGE).failed, false);
  const row = glossary_row(short_parts_of_text('const cr_wx = 1;'), PAGE);
  assert.equal(row.failed, true);
  assert.match(row.text, /FAILED: wx/);
});

test('the page lists table parts and the whole-words line; a meaning-unknown row is counted', () => {
  assert.deepEqual([...listed_parts(PAGE)].sort(), ['cr', 'day', 'max', 'zq']);
  assert.equal(unknown_meaning(PAGE).length, 1);
});
