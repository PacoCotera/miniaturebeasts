// Unit tests of the step of format 23 to 24 (migrate.mjs) and of the fields the calm window keeps (record-others.mjs pl_cr_visitor and
// lc_visitor, record-habit.mjs night_calm_win): a record round-trips with them, a format 23 text brings every one its start value (nobody
// drew a visitor, no window has gone today), and a value past what a field holds is refused.
// Run: node --test src/store/save/migrate-24.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { CR_MAX, NO_VISITOR } from '../../data/creatures.mjs';
import { CW_DRAWN, CW_OFF, CW_CAME } from '../../data/habit.mjs';

const CALM_FIELDS = ['pl_cr_visitor', 'lc_visitor', 'night_calm_win'];

function with_calm() {
  const rec = save_new();
  rec.pl_cr_visitor[196 * CR_MAX + 2] = 1000565;
  rec.lc_visitor[3] = 40;
  rec.night_calm_win[8] = CW_DRAWN | CW_CAME;
  rec.night_calm_win[276] = CW_OFF;
  return rec;
}

test('the format is 24', () => {
  assert.equal(SAVE_FORMAT, 24);
});

test('a record holding the calm window\'s fields reads back as it was written', () => {
  const rec = with_calm();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no visitor drawn and no window gone', () => {
  const rec = save_new();
  assert.ok(rec.pl_cr_visitor.every((id) => id === NO_VISITOR));
  assert.ok(rec.lc_visitor.every((id) => id === NO_VISITOR));
  assert.ok(rec.night_calm_win.every((state) => state === 0));
});

test('a format 23 text: every field of the calm window starts at its start value', () => {
  const doc = JSON.parse(codec_write(with_calm()));
  for (const key of CALM_FIELDS) delete doc[key];
  doc.format = 23;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const fresh = save_new();
  for (const key of CALM_FIELDS) assert.deepEqual(back.record[key], fresh[key], key);
});

test('a window state no field holds is refused', () => {
  const doc = JSON.parse(codec_write(save_new()));
  doc.night_calm_win = new Array(9).fill(0);
  doc.night_calm_win[8] = 16;
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
