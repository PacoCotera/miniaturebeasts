// Unit tests of the step of format 30 to 31 (migrate.mjs) and of the field it adds (record-habit.mjs, night_calmed, the day's record of
// the calm habit): a record round-trips with it, a format 30 text reads with no calm habit played and keeps the shake and sleep records.
// Run: node --test src/store/save/migrate-31.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { DAY_PLAYED, DAY_LOST } from '../../data/habit.mjs';

function as_30(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.night_calmed;
  doc.format = 30;
  return JSON.stringify(doc);
}

test('a record holding the day\'s calm habit reads back as it was written', () => {
  const rec = save_new();
  rec.night_calmed[8] = DAY_PLAYED;
  rec.night_calmed[200] = DAY_LOST;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no calm habit recorded', () => {
  assert.ok(save_new().night_calmed.every((state) => state === 0));
});

test('a format 30 text: no calm habit is recorded, the shake and sleep records stay', () => {
  const rec = save_new();
  rec.night_shake[8] = DAY_PLAYED;
  rec.night_sleep[9] = DAY_LOST;
  const back = codec_read(as_30(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.ok(back.record.night_calmed.every((state) => state === 0));
  assert.equal(back.record.night_shake[8], DAY_PLAYED);
  assert.equal(back.record.night_sleep[9], DAY_LOST);
});
