// Unit tests of the step of format 36 to 37 (migrate.mjs) and of the field it adds (record-pages.mjs, looks: whether each Loika shows the
// saddle): a record round-trips with its answers, a format 36 text reads with every answer unknown, and a value past the saddle is refused.
// Run: node --test src/store/save/migrate-37.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';
import { LOOKS_UNKNOWN, LOOKS_PLAIN, LOOKS_SADDLE } from '../../data/her.mjs';

function as_36(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.looks;
  doc.format = 36;
  return JSON.stringify(doc);
}

test('a record with answers round-trips', () => {
  const rec = save_new();
  rec.looks[12] = LOOKS_SADDLE;
  rec.looks[13] = LOOKS_PLAIN;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.looks[12], back.record.looks[13], back.record.looks[14]], [LOOKS_SADDLE, LOOKS_PLAIN, LOOKS_UNKNOWN]);
  assert.deepEqual(back.record, rec);
});

test('a format 36 text reads with every answer unknown', () => {
  const back = codec_read(as_36(save_new()));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.looks.every((looks) => looks === LOOKS_UNKNOWN), true);
});

test('an answer past the saddle is refused', () => {
  const rec = save_new();
  rec.looks[3] = LOOKS_PLAIN;
  const doc = JSON.parse(codec_write(rec));
  doc.looks[3] = LOOKS_SADDLE + 1;
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
