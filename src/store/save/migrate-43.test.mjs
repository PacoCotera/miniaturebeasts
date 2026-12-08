// Unit tests of the step of format 42 to 43 (migrate.mjs): the last start (last_start of record-map.mjs) round-trips, and a format 42 text
// reads with none kept.
// Run: node --test src/store/save/migrate-43.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

test('the last start round-trips', () => {
  const rec = save_new();
  rec.last_start[0] = 217;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.last_start[0], 217);
});

test('a format 42 text reads with no last start kept', () => {
  const doc = JSON.parse(codec_write(save_new()));
  delete doc.last_start;
  doc.format = 42;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.last_start[0], -1);
});
