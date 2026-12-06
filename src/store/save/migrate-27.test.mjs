// Unit tests of the step of format 26 to 27 (migrate.mjs) and of the field it adds (record-map.mjs, target_cell, the place he made his
// target): a record round-trips with it, a format 26 text reads with no target, and a target that is not a place of the map is refused.
// Run: node --test src/store/save/migrate-27.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, MAP_CELLS } from '../../data/save-limits.mjs';

function as_26(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.target_cell;
  doc.format = 26;
  return JSON.stringify(doc);
}

test('a record with a target round-trips', () => {
  const rec = save_new();
  rec.target_cell[0] = 137;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.target_cell[0], 137);
  assert.deepEqual(back.record, rec);
});

test('a new record has no target', () => {
  assert.equal(save_new().target_cell[0], -1);
});

test('a format 26 text reads with no target', () => {
  const rec = save_new();
  rec.exp_on = 1;
  const back = codec_read(as_26(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.target_cell[0], -1);
});

test('a target that is no place of the map is refused', () => {
  for (const cell of [MAP_CELLS, -2]) {
    const doc = JSON.parse(codec_write(save_new()));
    doc.target_cell = [cell];
    assert.notEqual(codec_read(JSON.stringify(doc)).err, SAVE_OK, 'cell ' + cell);
  }
});
