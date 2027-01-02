// Tests of the codec's bounds at read: a value over the width of its list and a count over its list are refused, never wrapped or
// clamped (review round 1, section 2).
// Run: node --test src/store/save/codec.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SP_N } from '../../data/species.mjs';
import { SAVE_OK, SAVE_ERR_SIZE, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';

// The text of a record with one field changed after the write.
function text_with(field, value) {
  const doc = JSON.parse(codec_write(save_new()));
  doc[field] = value;
  return JSON.stringify(doc);
}

test('a value over the width of its list is refused: 300 in a byte list would read as 44', () => {
  const rec = save_new();
  assert.ok(rec.pl_cr_n instanceof Uint8Array);
  assert.equal(codec_read(text_with('pl_cr_n', [300])).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_with('pl_cr_n', [-1])).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_with('pl_cr_n', [255])).err, SAVE_OK);
  assert.equal(codec_read(text_with('cr_id', [2147483648])).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_with('hold_pod_gs', [4294967295])).err, SAVE_OK);
  assert.equal(codec_read(text_with('exp_find', SP_N)).err, SAVE_ERR_FIELD);   // one number, not a list: a kind that does not exist
  assert.equal(codec_read(text_with('exp_find', -2)).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_with('exp_find', SP_N - 1)).err, SAVE_OK);
});

test('a count over the list it counts is refused', () => {
  const rec = save_new();
  assert.equal(codec_read(text_with('hold_pod_n', rec.hold_pod_how.length + 1)).err, SAVE_ERR_SIZE);
  assert.equal(codec_read(text_with('cr_count', 100000)).err, SAVE_ERR_SIZE);
  assert.equal(codec_read(text_with('bay_n', -1)).err, SAVE_ERR_SIZE);
  const full = codec_read(text_with('cr_count', rec.cr_id.length));
  assert.equal(full.err, SAVE_OK);
  assert.equal(full.record.cr_count, rec.cr_id.length);
});
