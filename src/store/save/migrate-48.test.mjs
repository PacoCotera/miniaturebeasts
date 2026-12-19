// Unit tests of the step of format 47 to 48 (migrate-48.mjs): the met list of a format 47 text keeps each id's first row only.
// Run: node --test src/store/save/migrate-48.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

function text_47(ids) {
  const rec = save_new();
  rec.named_count = ids.length;
  ids.forEach((id, k) => { rec.named_id[k] = id; });
  const doc = JSON.parse(codec_write(rec));
  doc.format = 47;
  return JSON.stringify(doc);
}

test('a format 47 met list of [5, 802, 802, 9, 802] reads as [5, 802, 9], count 3', () => {
  const back = codec_read(text_47([5, 802, 802, 9, 802]));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.named_count, 3);
  assert.deepEqual(Array.from(back.record.named_id.subarray(0, 4)), [5, 802, 9, 0]);
});

test('a met list with no repeat is not changed', () => {
  const back = codec_read(text_47([7, 3, 802, 9]));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.named_count, 4);
  assert.deepEqual(Array.from(back.record.named_id.subarray(0, 5)), [7, 3, 802, 9, 0]);
});
