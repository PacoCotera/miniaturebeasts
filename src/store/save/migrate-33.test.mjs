// Unit tests of the step of format 32 to 33 (migrate.mjs) and of the field it adds (record-pieces.mjs, wx_last_storm, where the last turn
// said the storm was): a record round-trips with it, a format 32 text reads with none said and keeps what it had.
// Run: node --test src/store/save/migrate-33.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

function as_32(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.wx_last_storm;
  doc.format = 32;
  return JSON.stringify(doc);
}

test('a record that said where the storm was round-trips', () => {
  const rec = save_new();
  rec.wx_last_storm = 5;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.wx_last_storm, 5);
  assert.deepEqual(back.record, rec);
});

test('a new record has said no storm', () => {
  assert.equal(save_new().wx_last_storm, 0);
});

test('a format 32 text reads with no storm said, and keeps the trail he walked', () => {
  const rec = save_new();
  rec.wx_trail[137] = 3;
  const back = codec_read(as_32(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.wx_last_storm, 0);
  assert.equal(back.record.wx_trail[137], 3);
});
