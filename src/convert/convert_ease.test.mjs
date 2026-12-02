// Tests of the converter's ease half: a creature's ease, quiet count and stay count (`ease`, `quiet`, `crowd`) and the end of her bolt
// (`gone`), carried into the record and back out to the place's creatures.
// Synthetic saves only (fixtures.mjs). Run: node --test src/convert/convert_ease.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from './fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { EASE_WATCH, GONE_NONE, GONE_NIGHT_AT } from '../data/ease.mjs';

const NOW = Date.UTC(2026, 11, 1);
function converted(edit) {
  const old = fix_v10_afoot();
  edit(old);
  const r = save_convert(old, NOW);
  assert.equal(r.err, SAVE_OK);
  return r;
}
const cr = (old, list) => { old.exp.live['100'].cr = list; };
const row = (r, field) => r.dropped.find((d) => d.field === field);

test('a creature\'s ease, quiet count and stay count are carried; the rows are no longer dropped', () => {
  const r = converted((old) => cr(old, [
    { id: 5, sp: 0, x: 3, y: 4, st: 'alert', ease: 2, quiet: 1, crowd: 4 },
    { id: 6, sp: 0, x: 5, y: 5, st: 'idle' },
  ]));
  const rec = r.record;
  assert.deepEqual([rec.lc_ease[0], rec.lc_quiet[0], rec.lc_crowd[0]], [EASE_WATCH, 1, 4]);
  assert.deepEqual([rec.lc_ease[1], rec.lc_quiet[1], rec.lc_crowd[1]], [0, 0, 0]);
  for (const f of ['exp.live{}.cr[].ease', 'exp.live{}.cr[].quiet', 'exp.live{}.cr[].crowd']) assert.equal(row(r, f), undefined, f);
});

test('a bolt that stands keeps its end: a day\'s bolt its part of day and its far count, a night\'s the night the save is at; one that has ended is no bolt and her ease 3 is 0', () => {
  const r = converted((old) => {
    old.day.spent = 60;   // the morning
    cr(old, [
      { id: 5, sp: 0, x: 3, y: 4, st: 'flee', ease: 3, gone: { t: null, night: null, part: 'morning', rest: 2 } },
      { id: 6, sp: 0, x: 5, y: 5, st: 'flee', ease: 3, gone: { t: null, night: old.turn, part: 'night' } },
      { id: 7, sp: 0, x: 6, y: 5, st: 'flee', ease: 3, gone: { t: null, night: null, part: 'dusk' } },
    ]);
  });
  const rec = r.record;
  assert.deepEqual([rec.lc_gone[0], rec.lc_gone_key[0], rec.lc_gone_rest[0], rec.lc_ease[0]], [1, 1, 2, 3]);
  assert.deepEqual([rec.lc_gone[1], rec.lc_gone_key[1] >= GONE_NIGHT_AT, rec.lc_ease[1]], [1, true, 3]);
  assert.deepEqual([rec.lc_gone[2], rec.lc_gone_key[2], rec.lc_ease[2]], [0, GONE_NONE, 0]);
});
