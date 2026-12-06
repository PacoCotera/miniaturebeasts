// Unit tests of the step of format 39 to 40 (migrate.mjs): the strike marks drawn for places not held (fp_sk_* of record-pieces.mjs)
// round-trip, a cell off the map is refused, and a format 39 text reads with none kept.
// Run: node --test src/store/save/migrate-40.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

test('the strike marks drawn for places not held round-trip, the draw whole to 32 bits', () => {
  const rec = save_new();
  rec.fp_sk_count = 2;
  rec.fp_sk_cell[0] = 40;
  rec.fp_sk_cell[1] = 319;
  rec.fp_sk_born[0] = 7;
  rec.fp_sk_born[1] = 12;
  rec.fp_sk_draw[0] = 4294967295;
  rec.fp_sk_draw[1] = 123456789;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a strike mark kept for a cell off the map is refused', () => {
  const rec = save_new();
  rec.fp_sk_count = 1;
  rec.fp_sk_cell[0] = 320;
  assert.notEqual(codec_read(codec_write(rec)).err, SAVE_OK);
});

test('a format 39 text reads with no strike mark kept', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const key of ['fp_sk_count', 'fp_sk_cell', 'fp_sk_born', 'fp_sk_draw']) delete doc[key];
  doc.format = 39;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.fp_sk_count, 0);
  assert.equal(old.record.fp_sk_draw.every((draw) => draw === 0), true);
});
