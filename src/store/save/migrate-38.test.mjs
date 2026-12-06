// Unit tests of the step of format 37 to 38 (migrate.mjs) and of the field it adds (record-map.mjs, pl_signs: the slow beat and the charged
// stone the Probe's sweep read in a place): a record round-trips with its signs, a format 37 text reads with no place signed, and a bit
// past the two is refused. Run: node --test src/store/save/migrate-38.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_ALL } from '../../data/map.mjs';

function as_37(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.pl_signs;
  doc.format = 37;
  return JSON.stringify(doc);
}

test('a record with signs round-trips', () => {
  const rec = save_new();
  rec.pl_signs[12] = SWEEP_BEAT;
  rec.pl_signs[13] = SWEEP_ALL;
  rec.pl_tracks_turn[13] = 21;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.pl_signs[12], back.record.pl_signs[13], back.record.pl_signs[14]], [SWEEP_BEAT, SWEEP_ALL, 0]);
  assert.deepEqual(back.record, rec);
});

test('a format 37 text reads with no place signed', () => {
  const rec = save_new();
  rec.pl_tracks[5] = 0b11;
  rec.pl_tracks_turn[5] = 4;
  const back = codec_read(as_37(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.pl_signs.every((signs) => signs === 0), true);
  assert.deepEqual([back.record.pl_tracks[5], back.record.pl_tracks_turn[5]], [0b11, 4], 'the tracks and their turn are kept');
});

test('a bit past the beat and the charge is refused', () => {
  const rec = save_new();
  rec.pl_signs[3] = SWEEP_BOLT;
  const doc = JSON.parse(codec_write(rec));
  doc.pl_signs[3] = SWEEP_ALL + 1;
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
