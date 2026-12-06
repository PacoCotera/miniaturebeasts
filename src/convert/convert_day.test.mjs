// Tests of the converter's day half: the fed keys of `day.hab` become the record's fed list, the rest of `day.hab` stays dropped and counted. Synthetic saves only (fixtures.mjs).
// Run: node --test src/convert/convert_day.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_idle } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { FED_MAX, ID_MAX } from '../data/night.mjs';
import { DAY_PLAYED, DAY_LOST, DAY_MISSED } from '../data/habit.mjs';

function converted(hab) {
  const old = fix_v10_idle();
  old.day.hab = hab;
  const r = save_convert(old, Date.UTC(2026, 11, 1));
  assert.equal(r.err, SAVE_OK);
  return r;
}

const hab_row = (r) => r.dropped.find((d) => d.field === 'day.hab');

test('the fed keys of day.hab are carried in the order listed; played, lost and missed stay dropped, counted', () => {
  const r = converted({ 'fed:12': 1, 'played:12': 1, 'fed:7': 1, 'lost:9': 1, 'missed:3': 1 });
  assert.equal(r.record.night_fed_count, 2);
  assert.deepEqual(Array.from(r.record.night_fed_id.slice(0, 2)), [12, 7]);
  assert.equal(hab_row(r).count, 3);
});

test('a day.hab with only fed keys leaves no dropped line; an empty or missing one carries nothing', () => {
  const r = converted({ 'fed:5': 1 });
  assert.equal(r.record.night_fed_count, 1);
  assert.equal(hab_row(r), undefined);
  assert.equal(converted({}).record.night_fed_count, 0);
  const old = fix_v10_idle();
  delete old.day.hab;
  assert.equal(save_convert(old, Date.UTC(2026, 11, 1)).record.night_fed_count, 0);
});

test('a fed key with a false value, a bad id or one past the table is not carried, and the list stops at its size', () => {
  const hab = { 'fed:3': 0, 'fed:x': 1, ['fed:' + ID_MAX]: 1 };
  for (let i = 0; i < FED_MAX + 2; i++) hab['fed:' + (20 + i)] = 1;
  const r = converted(hab);
  assert.equal(r.record.night_fed_count, FED_MAX);
  assert.equal(r.record.night_fed_id[0], 20);
  assert.equal(hab_row(r).count, 3 + 2);
});

test('the sleep, shake and calm keys of day.hab are the day\'s records, each in its own; an unknown state stays dropped', () => {
  const r = converted({
    '12:sleep': 'played', '12:shake': 'lost', '7:shake': 'played', '9:shake': 'missed', '4:calm': 'played', '5:shake': 'nonsense',
  });
  assert.deepEqual([r.record.night_sleep[12], r.record.night_shake[12]], [DAY_PLAYED, DAY_LOST]);
  assert.deepEqual([r.record.night_shake[7], r.record.night_shake[9]], [DAY_PLAYED, DAY_MISSED]);
  assert.equal(r.record.night_shake[5], 0);
  assert.equal(r.record.night_sleep[7], 0);
  assert.equal(r.record.night_calmed[4], DAY_PLAYED);
  assert.equal(hab_row(r).count, 1);
});

test("the read keys of day.hab are carried as the prints read today, by Loika and haunt tile", () => {
  const r = converted({ "read:22:1,17": 1, "read:9:5,13": 1, "read:x:1,1": 1, "fed:3": 1 });
  assert.equal(r.record.night_read_n, 2);
  assert.deepEqual([r.record.night_read_id[0], r.record.night_read_x[0], r.record.night_read_y[0]], [22, 1, 17]);
  assert.deepEqual([r.record.night_read_id[1], r.record.night_read_x[1], r.record.night_read_y[1]], [9, 5, 13]);
  assert.equal(hab_row(r).count, 1);
});
