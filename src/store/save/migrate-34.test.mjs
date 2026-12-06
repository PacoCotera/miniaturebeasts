// Unit tests of the step of format 33 to 34 (migrate.mjs) and of the list it lengthens (record.mjs, named_id: the Loikas he named, in the
// order met): a record names as many as the realm has ids, and a format 33 text reads as it was.
// Run: node --test src/store/save/migrate-34.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_SIZE } from '../../data/save-limits.mjs';
import { ID_MAX, MET_MAX } from '../../data/night.mjs';

function as_33(rec) {
  const doc = JSON.parse(codec_write(rec));
  doc.format = 33;
  return JSON.stringify(doc);
}

test('a record that names 49 Loikas round-trips, in the order met', () => {
  const rec = save_new();
  rec.named_count = 49;
  for (let i = 0; i < 49; i++) rec.named_id[i] = 3 * i + 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.named_count, 49);
  assert.deepEqual(back.record, rec);
});

test('a record can name every id of the table and no more', () => {
  assert.equal(MET_MAX, ID_MAX);
  const rec = save_new();
  rec.named_count = MET_MAX;
  for (let i = 0; i < MET_MAX; i++) rec.named_id[i] = i;
  assert.equal(codec_read(codec_write(rec)).err, SAVE_OK);
  const doc = JSON.parse(codec_write(rec));
  doc.named_id.push(1);
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_SIZE);
});

test('a record keeps 28 pods waiting for their first visit, and a 65th is refused', () => {
  const rec = save_new();
  rec.pend_count = 28;
  for (let i = 0; i < 28; i++) { rec.pend_ret[i] = 300 + i; rec.pend_cell[i] = 100 + i; }
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual(back.record, rec);
  const doc = JSON.parse(codec_write(rec));
  doc.pend_ret = new Array(65).fill(1);
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_SIZE);
});

test('a place that was raining at his last action keeps it, and a format 33 text reads with every place dry', () => {
  const rec = save_new();
  rec.pl_rain_on[137] = 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.pl_rain_on[137], 1);
  assert.deepEqual(back.record, rec);
  const doc = JSON.parse(codec_write(rec));
  delete doc.pl_rain_on;
  doc.format = 33;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.pl_rain_on[137], 0);
});

test('a format 33 text reads with the 16 it named, in order', () => {
  const rec = save_new();
  rec.named_count = 16;
  for (let i = 0; i < 16; i++) rec.named_id[i] = 20 + i;
  const back = codec_read(as_33(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.named_count, 16);
  for (let i = 0; i < 16; i++) assert.equal(back.record.named_id[i], 20 + i);
  assert.equal(back.record.named_id[16], 0);
});
