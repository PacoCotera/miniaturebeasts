// Unit tests of the step of format 27 to 28 (migrate.mjs) and of the field it adds (record-map.mjs, target_who, the Loika he is finding): a
// record round-trips with it, a format 27 text reads with none, and a Loika that is no id of the realm is refused.
// Run: node --test src/store/save/migrate-28.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { ID_MAX } from '../../data/night.mjs';

function as_27(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.target_who;
  doc.format = 27;
  return JSON.stringify(doc);
}

test('a record with a Loika as the target round-trips', () => {
  const rec = save_new();
  rec.target_who[0] = 87;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.target_who[0], 87);
  assert.deepEqual(back.record, rec);
});

test('a new record has no Loika as the target', () => {
  assert.equal(save_new().target_who[0], -1);
});

test('a format 27 text reads with no Loika as the target, and keeps the place it had', () => {
  const rec = save_new();
  rec.exp_on = 1;
  rec.target_cell[0] = 137;
  const back = codec_read(as_27(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.target_who[0], -1);
  assert.equal(back.record.target_cell[0], 137);
});

test('a Loika that is no id of the realm is refused', () => {
  for (const id of [ID_MAX, -2]) {
    const doc = JSON.parse(codec_write(save_new()));
    doc.target_who = [id];
    assert.notEqual(codec_read(JSON.stringify(doc)).err, SAVE_OK, 'id ' + id);
  }
});
