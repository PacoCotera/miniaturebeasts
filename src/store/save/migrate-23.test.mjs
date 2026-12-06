// Unit tests of the step of format 22 to 23 (migrate.mjs) and of the day's record of the shake habit (record-habit.mjs, night_shake): a
// record round-trips with it, a format 22 text starts with no shake recorded and its waiting tell and beat lines name the sleep habit, and
// a record read at the newest format keeps them as written. Run: node --test src/store/save/migrate-23.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { DAY_PLAYED, DAY_LOST, HAB_SLEEP, HAB_SHAKE } from '../../data/habit.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST } from '../../data/codes.mjs';

function with_shake() {
  const rec = save_new();
  rec.night_shake[8] = DAY_PLAYED;
  rec.night_shake[200] = DAY_LOST;
  return rec;
}

test('a record holding the day\'s shake reads back as it was written', () => {
  const rec = with_shake();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no shake recorded', () => {
  assert.ok(save_new().night_shake.every((state) => state === 0));
});

test('a format 22 text: no shake is recorded and the sleep record stays', () => {
  const rec = with_shake();
  rec.night_sleep[8] = DAY_PLAYED;
  const doc = JSON.parse(codec_write(rec));
  delete doc.night_shake;
  doc.format = 22;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record.night_shake, save_new().night_shake);
  assert.equal(back.record.night_sleep[8], DAY_PLAYED);
});

test('a format 22 text: a waiting tell or beat line is the sleep habit\'s; any other line is left as it was', () => {
  const rec = save_new();
  rec.held_n = 3;
  rec.held_kind.set([MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST]);
  rec.held_a.set([1, 2, 7]);
  const doc = JSON.parse(codec_write(rec));
  doc.format = 22;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual(Array.from(back.record.held_b.subarray(0, 3)), [HAB_SLEEP, HAB_SLEEP, 0]);
  assert.deepEqual(Array.from(back.record.held_a.subarray(0, 3)), [1, 2, 7]);
});

test('a format 23 text keeps a waiting shake line as written', () => {
  const rec = save_new();
  rec.held_n = 1;
  rec.held_kind[0] = MSG_HAB_BEAT;
  rec.held_b[0] = HAB_SHAKE;
  const back = codec_read(codec_write(rec));
  assert.equal(back.record.held_b[0], HAB_SHAKE);
});
