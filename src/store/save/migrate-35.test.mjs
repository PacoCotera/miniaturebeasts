// Unit tests of the step of format 34 to 35 (migrate.mjs): the far-place record (fp_ch, fp_cup of record-pieces.mjs) round-trips, a list
// of the wrong length is refused, and a format 34 text reads with nothing kept for a place not held.
// Run: node --test src/store/save/migrate-35.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_SIZE } from '../../data/save-limits.mjs';

test('what the storm did to the places not held round-trips', () => {
  const rec = save_new();
  rec.fp_ch[10] = 0x3a;
  rec.fp_cup[39] = 0x80;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a list of the wrong length is refused', () => {
  const doc = JSON.parse(codec_write(save_new()));
  doc.fp_cup = new Array(41).fill(1);
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_SIZE);
});

test('a format 34 text reads with no charge and no filled cup kept', () => {
  const doc = JSON.parse(codec_write(save_new()));
  delete doc.fp_ch;
  delete doc.fp_cup;
  doc.format = 34;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.fp_ch.every((nibbles) => nibbles === 0), true);
  assert.equal(old.record.fp_cup.every((bits) => bits === 0), true);
});
