// Tests of the converter's habit half: the sleep habit a creature plays (`hb`), the day's sleep keys, what her sleep card has learnt
// (`habits{}`), the tiles of her four haunts (`ind.hs`) and whether her bolt
// still stands (`gone`). Synthetic saves only (fixtures.mjs). Run: node --test src/convert/convert_habit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { SLOT_N, TILE_KEY } from '../data/creatures.mjs';
import { HAB_NONE, HAB_SLEEP, DAY_PLAYED, DAY_LOST, DAY_MISSED, GOT_COAT, GOT_FACE, GOT_PLACE } from '../data/habit.mjs';

const NOW = Date.UTC(2026, 11, 1);
// The save's day is at light 60 (the morning) of turn 3.
function converted(edit) {
  const old = fix_v10_afoot();
  edit(old);
  const r = save_convert(old, NOW);
  assert.equal(r.err, SAVE_OK);
  return r;
}
const row = (r, field) => r.dropped.find((d) => d.field === field);
const cr = (old, list) => { old.exp.live['100'].cr = list; };

test('a key <id>:sleep of day.hab is the day\'s sleep record (played, lost, missed); the calm and shake keys stay dropped, counted', () => {
  const r = converted((old) => { old.day.hab = { '12:sleep': 'played', '7:sleep': 'lost', '9:sleep': 'missed', '87:calm': 'played', '5:sleep': 'later' }; });
  assert.equal(r.record.night_sleep[12], DAY_PLAYED);
  assert.equal(r.record.night_sleep[7], DAY_LOST);
  assert.equal(r.record.night_sleep[9], DAY_MISSED);
  assert.equal(r.record.night_sleep[5], 0);
  assert.equal(row(r, 'day.hab').count, 2);
});

test('habits{}: what her sleep card has learnt is carried as its three bits; the rest of her records stays dropped, one for each', () => {
  const r = converted((old) => {
    old.habits = {
      12: { sleep: { got: { coat: 1, place: 1 }, ranges: { near: 1 }, best: 'near', plays: 1 } },
      7: { sleep: { got: { face: 1 } }, calm: { got: {}, ranges: {} } },
      9: { sleep: { got: {} } },
    };
  });
  assert.deepEqual([r.record.night_sleep_got[12], r.record.night_sleep_got[7], r.record.night_sleep_got[9]], [GOT_COAT | GOT_PLACE, GOT_FACE, 0]);
  assert.equal(row(r, 'habits').count, 2, 'Loika 12\'s notes of her sleep and Loika 7\'s calm habit');
  const only = converted((old) => { old.habits = { 3: { sleep: { got: { coat: 1, face: 1, place: 1 } } } }; });
  assert.equal(only.record.night_sleep_got[3], GOT_COAT | GOT_FACE | GOT_PLACE);
  assert.equal(row(only, 'habits'), undefined);
});

test('a creature playing the sleep habit carries its three numbers; a calm or shake habit is counted; her notes are counted', () => {
  const r = converted((old) => {
    cr(old, [
      { id: 5, sp: 0, x: 3, y: 4, st: 'hab', hb: { k: 'sleep', n: 5, tell: 3, notes: {}, pose: 'idle' } },
      { id: 6, sp: 0, x: 5, y: 5, st: 'hab', hb: { k: 'calm', n: 1, tell: 2, v: 9, notes: {} } },
      { id: 7, sp: 0, x: 6, y: 5, st: 'hab', hb: { k: 'sleep', n: 0, tell: 4, notes: { front: 'near' } } },
      { id: 8, sp: 0, x: 7, y: 5, st: 'idle' },
    ]);
  });
  const rec = r.record;
  assert.deepEqual([0, 1, 2, 3].map((t) => rec.lc_hab[t]), [HAB_SLEEP, HAB_NONE, HAB_SLEEP, HAB_NONE]);
  assert.deepEqual([rec.lc_hab_n[0], rec.lc_hab_tell[0], rec.lc_hab_n[2], rec.lc_hab_tell[2]], [5, 3, 0, 4]);
  assert.equal(row(r, 'exp.live{}.cr[].hb').count, 1);
  assert.equal(row(r, 'exp.live{}.cr[].hb.notes').count, 1);
  assert.equal(r.dropped.every((d) => d.listed === 1), true, 'nothing is dropped without a row');
});

test('the tiles of her four haunts are carried; a haunt the save has none for is none; a creature with no traits has none', () => {
  const r = converted((old) => {
    cr(old, [
      { id: 5, sp: 0, x: 3, y: 4, st: 'idle', ind: { doings: {}, hs: { water: { k: 'reed', x: 4, y: 8, i: 7 }, grass: { k: 'sweep', x: 17, y: 1, i: 1 }, third: null, bed: { k: 'sweep', x: 16, y: 4, i: 3 } } } },
      { id: 6, sp: 0, x: 5, y: 5, st: 'idle' },
    ]);
  });
  const at = (t) => Array.from(r.record.lc_hs_at.slice(t * SLOT_N, t * SLOT_N + SLOT_N));
  assert.deepEqual(at(0), [8 * TILE_KEY + 4, 1 * TILE_KEY + 17, -1, 4 * TILE_KEY + 16]);
  assert.deepEqual(at(1), [-1, -1, -1, -1]);
});

test('her bolt is carried only while it still stands: a night\'s bolt in the turn it was made, a day\'s bolt in the part of day it was made; a day\'s bolt with no part ends on her first action', () => {
  const r = converted((old) => {
    cr(old, [
      { id: 1, sp: 0, x: 1, y: 1, gone: { t: null, night: 3 } },
      { id: 2, sp: 0, x: 2, y: 1, gone: { t: null, night: 2 } },
      { id: 3, sp: 0, x: 3, y: 1, gone: { t: null, night: null, part: 'morning' } },
      { id: 4, sp: 0, x: 4, y: 1, gone: { t: null, night: null, part: 'dusk' } },
      { id: 5, sp: 0, x: 5, y: 1, gone: { t: null, night: null } },
      { id: 6, sp: 0, x: 6, y: 1, gone: null },
    ]);
  });
  assert.deepEqual(Array.from(r.record.lc_gone.slice(0, 6)), [1, 0, 1, 0, 0, 0]);
});
