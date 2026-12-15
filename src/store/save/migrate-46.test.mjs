// Unit test of the step of format 45 to 46 (migrate.mjs): a tell line waiting from an older save is dropped, the other waiting notes
// keep their order. Run: node --test src/store/save/migrate-46.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT } from '../../data/codes.mjs';

test('a format 45 text with a tell line waiting loses that line and keeps the others in order', () => {
  const rec = save_new();
  rec.held_n = 3;
  rec.held_kind.set([MSG_HAB_BEAT, MSG_HAB_TELL, MSG_HAB_BEAT]);
  rec.held_a.set([1, 2, 3]);
  const doc = JSON.parse(codec_write(rec));
  doc.format = 45;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.held_n, 2);
  assert.deepEqual(Array.from(back.record.held_kind.subarray(0, 3)), [MSG_HAB_BEAT, MSG_HAB_BEAT, 0]);
  assert.deepEqual(Array.from(back.record.held_a.subarray(0, 3)), [1, 3, 0]);
});
