// Unit tests of the step of format 31 to 32 (migrate.mjs) and of the field it adds (record.mjs, dock_broken: the Probe broke and is not
// mended yet): a record round-trips with it, a format 31 text reads as not broken.
// Run: node --test src/store/save/migrate-32.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

function as_31(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.dock_broken;
  doc.format = 31;
  return JSON.stringify(doc);
}

test('a record of a broken Probe round-trips', () => {
  const rec = save_new();
  rec.dock_broken = 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.dock_broken, 1);
  assert.deepEqual(back.record, rec);
});

test('a new record is not broken', () => {
  assert.equal(save_new().dock_broken, 0);
});

test('a format 31 text reads as not broken and keeps its plates', () => {
  const rec = save_new();
  rec.shield = 2;
  const back = codec_read(as_31(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.dock_broken, 0);
  assert.equal(back.record.shield, 2);
});
