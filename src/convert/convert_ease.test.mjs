// Tests of the converter's ease half: a creature's ease, quiet count and stay count (`ease`, `quiet`, `crowd`) and the end of her bolt
// (`gone`), carried into the record and back out to the place's creatures.
// Synthetic saves only (fixtures.mjs). Run: node --test src/convert/convert_ease.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { EASE_WATCH, GONE_NONE, GONE_NIGHT_AT } from '../data/ease.mjs';
import { PART_FROM } from '../data/day.mjs';
import { DAY_OLD_TO_NEW } from '../store/save/migrate-54.mjs';
import { TILE_KEY } from '../data/creatures.mjs';
import { WORD_PARTS } from '../data/words.mjs';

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

// The save's clock decides which part of day it is: a day's bolt made in part p stands from the light spent where p starts
// (PART_FROM[p]) and not one unit before. The old game's save counts the old day of 600 light: a third of the numbers of the day in force.
test('a day\'s bolt stands exactly from the light its part of day starts at', () => {
  for (let p = 1; p < PART_FROM.length; p++) {
    const from = PART_FROM[p] / DAY_OLD_TO_NEW;
    for (const [spent, key] of [[from, p], [from - 1, GONE_NONE]]) {
      const r = converted((old) => {
        old.day.spent = spent;
        cr(old, [{ id: 5, sp: 0, x: 3, y: 4, st: 'flee', ease: 3, gone: { t: null, night: null, part: WORD_PARTS[p] } }]);
      });
      assert.equal(r.record.lc_gone_key[0], key, 'old spent ' + spent + ', bolt made in ' + WORD_PARTS[p]);
    }
  }
});

test('her quiet count is kept up to 255; a save with no lead keeps lead_id at -1', () => {
  const r = converted((old) => {
    old.lead = null;
    cr(old, [{ id: 5, sp: 0, x: 3, y: 4, st: 'alert', ease: 1, quiet: 40, crowd: 300 }]);
  });
  assert.equal(r.record.lc_quiet[0], 40);
  assert.equal(r.record.lc_crowd[0], 255);
  assert.equal(r.record.lead_id, -1);
});

test('a bolt that stands keeps its end: a day\'s bolt its part of day and its far count, a night\'s the night the save is at; one the clock has ended has no end (key none) and stays hers until her first action', () => {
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
  assert.deepEqual([rec.lc_gone[2], rec.lc_gone_key[2], rec.lc_ease[2]], [1, GONE_NONE, 3]);   // ended by the clock, still hers until her first action
});

test('a bolt\'s target (`gone.t`) is carried as its tile; a bolt with none, or a creature not bolted, has none', () => {
  const r = converted((old) => cr(old, [
    { id: 5, sp: 0, x: 3, y: 4, st: 'flee', ease: 3, gone: { t: { x: 9, y: 12 }, night: null, part: 'morning' } },
    { id: 6, sp: 0, x: 5, y: 5, st: 'flee', ease: 3, gone: { t: null, night: null, part: 'morning' } },
    { id: 7, sp: 0, x: 6, y: 5, st: 'idle' },
  ]));
  assert.deepEqual(Array.from(r.record.lc_gone_tile.slice(0, 3)), [12 * TILE_KEY + 9, -1, -1]);
});
