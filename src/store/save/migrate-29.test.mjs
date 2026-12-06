// Unit tests of the step of format 28 to 29 (migrate.mjs) and of the field it adds (record-pieces.mjs, wx_trail, the cells he walked on the
// map): a record round-trips with a trail, a format 28 text reads with none walked and keeps what it had.
// Run: node --test src/store/save/migrate-29.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

function as_28(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.wx_trail;
  doc.format = 28;
  return JSON.stringify(doc);
}

test('a record with a trail round-trips', () => {
  const rec = save_new();
  rec.wx_trail[0] = 1;
  rec.wx_trail[137] = 3;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.wx_trail[137], 3);
  assert.deepEqual(back.record, rec);
});

test('a new record has walked nowhere', () => {
  assert.equal(save_new().wx_trail.every((bits) => bits === 0), true);
});

test('a format 28 text reads with no trail, and keeps the cells the day marked', () => {
  const rec = save_new();
  rec.wx_marks[40] = 1;
  const back = codec_read(as_28(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.wx_trail.every((bits) => bits === 0), true);
  assert.equal(back.record.wx_marks[40], 1);
});
