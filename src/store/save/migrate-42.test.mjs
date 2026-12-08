// Unit tests of the step of format 41 to 42 (migrate.mjs): his own marks (mark_* of record-map.mjs) round-trip, and a format 41 text reads
// with none kept.
// Run: node --test src/store/save/migrate-42.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { MARKS_MAX } from '../../data/map.mjs';

test('his marks round-trip, eight of them with the last tile of a place', () => {
  const rec = save_new();
  rec.mark_count = MARKS_MAX;
  for (let i = 0; i < MARKS_MAX; i++) {
    rec.mark_cell[i] = 319 - i;
    rec.mark_x[i] = i + 20;
    rec.mark_y[i] = 31 - i;
    rec.mark_shape[i] = i % 4;
  }
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a format 41 text reads with no mark kept', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const field of ['mark_count', 'mark_cell', 'mark_x', 'mark_y', 'mark_shape']) delete doc[field];
  doc.format = 41;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.mark_count, 0);
  assert.equal(old.record.mark_cell.every((cell) => cell === -1), true);
});
