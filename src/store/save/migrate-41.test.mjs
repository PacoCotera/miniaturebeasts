// Unit tests of the step of format 40 to 41 (migrate.mjs): the action count of each Loika's next idle beat (pl_cr_bt of record-ease.mjs)
// round-trips, and a format 40 text reads with none kept (0: her next try is set again 3 to 5 actions on).
// Run: node --test src/store/save/migrate-41.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { CR_MAX } from '../../data/creatures.mjs';

test('the next try of a Loika\'s beat round-trips, an action count past 255 whole', () => {
  const rec = save_new();
  rec.pl_cr_bt[0] = 7;
  rec.pl_cr_bt[CR_MAX + 3] = 1500;
  rec.pl_cr_bt[rec.pl_cr_bt.length - 1] = 65535;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a format 40 text reads with no next try kept', () => {
  const doc = JSON.parse(codec_write(save_new()));
  delete doc.pl_cr_bt;
  doc.format = 40;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.pl_cr_bt.every((act) => act === 0), true);
});
