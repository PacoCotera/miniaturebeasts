// Unit tests of the step of format 38 to 39 (migrate.mjs) and of the field it adds (record-pages.mjs, bed_seen: whether he saw a Loika at
// her bed from dusk on): a record round-trips with its beds seen, a format 38 text reads with none seen and the haunts kept, and a value
// past one is refused. Run: node --test src/store/save/migrate-39.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';
import { HINT_BED } from '../../data/diet.mjs';

const PARTS = save_new().her_keep_k.length / save_new().her_day.length;   // the parts of day her page keeps haunts for

function as_38(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.bed_seen;
  doc.format = 38;
  return JSON.stringify(doc);
}

test('a record with beds seen round-trips', () => {
  const rec = save_new();
  rec.bed_seen[3] = 1;
  rec.bed_seen[9] = 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.bed_seen[3], back.record.bed_seen[4], back.record.bed_seen[9]], [1, 0, 1]);
  assert.deepEqual(back.record, rec);
});

test('a format 38 text reads with no bed seen, and the haunts her page keeps stay', () => {
  const rec = save_new();
  rec.her_keep_k[3 * PARTS + 5] = HINT_BED;
  const back = codec_read(as_38(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.bed_seen.every((seen) => seen === 0), true);
  assert.equal(back.record.her_keep_k[3 * PARTS + 5], HINT_BED);
});

test('a value past one is refused', () => {
  const rec = save_new();
  rec.bed_seen[3] = 1;
  const doc = JSON.parse(codec_write(rec));
  doc.bed_seen[3] = 2;
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
