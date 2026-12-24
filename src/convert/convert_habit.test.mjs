// Tests of the converter's habit half: the sleep habit a creature plays (`hb`), the day's sleep keys, what her sleep card has learnt
// (`habits{}`), the tiles of her four haunts (`ind.hs`) and whether her bolt
// still stands (`gone`). Synthetic saves only (fixtures.mjs). Run: node --test src/convert/convert_habit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { ID_MAX } from '../data/night.mjs';
import { SLOT_N, TILE_KEY, NO_VISITOR } from '../data/creatures.mjs';
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_SHAKE, HAB_N, DAY_PLAYED, DAY_LOST, DAY_MISSED, GOT_COAT, GOT_FACE, GOT_PLACE, REC_NOTED, REC_KEPT,
  RANGE_FAR, RANGE_MID, RANGE_NEAR, NOTED_SLEEPER, NOTED_STILL, NOTED_SIGHT, CW_DRAWN, CW_BUSY, CW_ALONE, CW_OFF, CW_CAME,
} from '../data/habit.mjs';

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

test('a key <id>:sleep of day.hab is the day\'s sleep record (played, lost, missed); a calm key is the calm record', () => {
  const r = converted((old) => { old.day.hab = { '12:sleep': 'played', '7:sleep': 'lost', '9:sleep': 'missed', '87:calm': 'played', '5:sleep': 'later' }; });
  assert.equal(r.record.night_sleep[12], DAY_PLAYED);
  assert.equal(r.record.night_sleep[7], DAY_LOST);
  assert.equal(r.record.night_sleep[9], DAY_MISSED);
  assert.equal(r.record.night_sleep[5], 0);
  assert.equal(r.record.night_calmed[87], DAY_PLAYED);
  assert.equal(row(r, 'day.hab').count, 1);
});

test('habits{}: what her notes gave, a range noted and the keepsake given are carried by habit; the rest of her records stays dropped, one for each', () => {
  const r = converted((old) => {
    old.habits = {
      12: { sleep: { got: { coat: 1, place: 1 }, ranges: { near: 1 }, best: 'near', plays: 1 } },
      7: { sleep: { got: { face: 1 } }, still: { got: { face: 1 }, ranges: { near: 1 } }, calm: { got: {}, ranges: {}, sample: 'sc' } },
      9: { sleep: { got: {} }, shake: { got: {}, ranges: {}, sample: 'st' } },
    };
  });
  const at = (id, hab) => r.record.night_hab_rec[id * HAB_N + hab];
  assert.deepEqual([at(12, HAB_SLEEP), at(7, HAB_SLEEP), at(9, HAB_SLEEP)], [GOT_COAT | GOT_PLACE | REC_NOTED, GOT_FACE, 0]);
  assert.deepEqual([at(7, HAB_NONE), at(7, HAB_CALM), at(9, HAB_SHAKE)], [GOT_FACE | REC_NOTED, REC_KEPT, 0], 'a whisker is the calm record\'s; a tuft is the hold\'s');
  assert.equal(row(r, 'habits').count, 2, 'Loika 12\'s best and plays, and the tuft of Loika 9\'s shake record');
  const only = converted((old) => { old.habits = { 3: { sleep: { got: { coat: 1, face: 1, place: 1 } } } }; });
  assert.equal(only.record.night_hab_rec[3 * HAB_N + HAB_SLEEP], GOT_COAT | GOT_FACE | GOT_PLACE);
  assert.equal(row(only, 'habits'), undefined);
});

test('the keys sn:, st: and sight: of day.hab are the day\'s notes by range; a key the table lacks stays dropped', () => {
  const r = converted((old) => {
    old.day.hab = { 'sn:12:far': 1, 'st:12:near': 1, 'st:7:mid': 1, 'sight:7': 1, ['st:' + ID_MAX + ':far']: 1, 'st:7:close': 1 };
  });
  assert.equal(r.record.night_noted[12], (1 << (NOTED_SLEEPER + RANGE_FAR)) | (1 << (NOTED_STILL + RANGE_NEAR)));
  assert.equal(r.record.night_noted[7], (1 << (NOTED_STILL + RANGE_MID)) | (1 << NOTED_SIGHT));
  assert.equal(row(r, 'day.hab').count, 2);
});

test('a creature playing the sleep, calm or shake habit carries its numbers and notes; another habit is counted', () => {
  const r = converted((old) => {
    cr(old, [
      { id: 5, sp: 0, x: 3, y: 4, st: 'hab', hb: { k: 'sleep', n: 5, tell: 3, notes: {}, pose: 'idle' } },
      { id: 6, sp: 0, x: 5, y: 5, st: 'hab', hb: { k: 'calm', n: 1, tell: 2, v: 9, notes: {} } },
      { id: 7, sp: 0, x: 6, y: 5, st: 'hab', hb: { k: 'sleep', n: 0, tell: 4, notes: { near: 'near', far: 'far' } } },
      { id: 8, sp: 0, x: 7, y: 5, st: 'idle' },
      { id: 9, sp: 0, x: 8, y: 5, st: 'hab', hb: { k: 'shake', n: 2, tell: 3, notes: { mid: 'mid' } } },
      { id: 10, sp: 0, x: 9, y: 5, st: 'hab', hb: { k: 'dance', n: 2, tell: 3, notes: {} } },
    ]);
  });
  const rec = r.record;
  assert.deepEqual([0, 1, 2, 3, 4].map((t) => rec.lc_hab[t]), [HAB_SLEEP, HAB_CALM, HAB_SLEEP, HAB_NONE, HAB_SHAKE]);
  assert.equal(rec.lc_hab[5], HAB_NONE);
  assert.deepEqual([rec.lc_hab_n[1], rec.lc_hab_tell[1]], [1, 2]);
  assert.deepEqual([rec.lc_hab_n[0], rec.lc_hab_tell[0], rec.lc_hab_n[2], rec.lc_hab_tell[2]], [5, 3, 0, 4]);
  assert.deepEqual([rec.lc_hab_n[4], rec.lc_hab_tell[4]], [2, 3]);
  assert.deepEqual([rec.lc_hab_notes[0], rec.lc_hab_notes[2]], [0, (1 << RANGE_NEAR) | (1 << RANGE_FAR)]);
  assert.equal(rec.lc_hab_notes[4], 1 << RANGE_MID);
  assert.equal(row(r, 'exp.live{}.cr[].hb').count, 1);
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

test('her bolt is carried until her first action: a bolt the save\'s clock has ended is still hers, and only a creature with no bolt has none', () => {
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
  assert.deepEqual(Array.from(r.record.lc_gone.slice(0, 6)), [1, 1, 1, 1, 1, 0]);   // an ended bolt stays hers until her first action ends it
});

test('the keys cw: and cwc: of day.hab are the day\'s calm window: how it went and that the drawn one came; others stay dropped', () => {
  const r = converted((old) => {
    old.day.hab = {
      'cw:8': 'drawn', 'cwc:8': 1, 'cw:9': 'busy', 'cw:10': 'none', 'cw:11': 'off', 'cw:12': 'later', ['cw:' + ID_MAX]: 'drawn',
      'calm-logged:8': 1,
    };
  });
  assert.deepEqual([8, 9, 10, 11, 12].map((id) => r.record.night_calm_win[id]), [CW_DRAWN | CW_CAME, CW_BUSY, CW_ALONE, CW_OFF, 0]);
  assert.equal(row(r, 'day.hab').count, 3);
});

test('a creature\'s visitor is carried, and the reference\'s 0 is none', () => {
  const r = converted((old) => {
    cr(old, [
      { id: 8, sp: 0, x: 3, y: 4, st: 'idle', visitor: 1000565 },
      { id: 9, sp: 0, x: 5, y: 5, st: 'idle', visitor: 0 },
      { id: 10, sp: 2, x: 6, y: 5, st: 'idle', visit: { id: 8, until: 300 } },
    ]);
  });
  assert.deepEqual([0, 1, 2].map((t) => r.record.lc_visitor[t]), [1000565, NO_VISITOR, NO_VISITOR]);
  assert.deepEqual([r.record.lc_visit_id[2], r.record.lc_visit_until[2]], [8, 900]);
  assert.equal(r.dropped.every((d) => d.listed === 1), true, 'nothing is dropped without a row');
});
