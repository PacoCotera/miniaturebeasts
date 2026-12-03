// Unit tests of the step of format 17 to 18 (migrate.mjs) and of the creature's kind in the codec (record.mjs pl_cr_sp): a record
// round-trips with the kinds, and a format 17 text, which kept twelve creatures a place and
// no kind, reads with each creature in its own cell and slot of the sixteen, kind 0. Run: node --test src/store/save/migrate-18.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, MAP_CELLS } from '../../data/save-limits.mjs';
import { CR_MAX, SLOT_N } from '../../data/creatures.mjs';

const OLD = 12;   // the creatures a place kept in format 17

// A record as format 17 laid it out: creature k of cell c at c * 12 + k, and its fields as the test names them.
function old_record() {
  const rec = save_new();
  for (const [cell, n] of [[0, 1], [5, 3], [196, OLD]]) {
    rec.pl_cr_n[cell] = n;
    for (let k = 0; k < n; k++) {
      const at = cell * OLD + k;
      rec.pl_cr_id[at] = 100 + k;
      rec.pl_cr_x[at] = 3 + k;
      rec.pl_cr_y[at] = 7;
      rec.pl_cr_px[at] = 2 + k;
      rec.pl_cr_go_tile[at] = 40 + k;
      rec.pl_cr_st[at] = k % 3;
      rec.pl_cr_gone_key[at] = 5;
      for (let h = 0; h < SLOT_N; h++) rec.pl_cr_hs[at * SLOT_N + h] = 10 * k + h;
    }
  }
  return rec;
}

test('a record holding creatures of several kinds reads back as it was written', () => {
  const rec = old_record();
  rec.pl_cr_sp[5 * CR_MAX + 1] = 2;
  rec.pl_cr_sp[196 * CR_MAX + 15] = 13;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a format 17 text opens with each creature in its own place and slot of the sixteen, of kind 0, the room left at start values', () => {
  const doc = JSON.parse(codec_write(old_record()));
  delete doc.pl_cr_sp;
  doc.format = 17;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  const fresh = save_new();
  for (const [cell, n] of [[0, 1], [5, 3], [196, OLD]]) {
    assert.equal(r.pl_cr_n[cell], n);
    for (let k = 0; k < n; k++) {
      const at = cell * CR_MAX + k;
      const got = [r.pl_cr_id[at], r.pl_cr_x[at], r.pl_cr_y[at], r.pl_cr_px[at], r.pl_cr_go_tile[at], r.pl_cr_st[at], r.pl_cr_gone_key[at]];
      got.push(r.pl_cr_sp[at]);
      assert.deepEqual(got, [100 + k, 3 + k, 7, 2 + k, 40 + k, k % 3, 5, 0], cell + ':' + k);
      for (let h = 0; h < SLOT_N; h++) assert.equal(r.pl_cr_hs[at * SLOT_N + h], 10 * k + h);
    }
    for (let k = n; k < CR_MAX; k++) assert.equal(r.pl_cr_id[cell * CR_MAX + k], fresh.pl_cr_id[0], 'room ' + cell + ':' + k);
  }
  assert.ok(r.pl_cr_sp.every((v) => v === 0));
  assert.equal(r.pl_cr_px[5 * CR_MAX + 3], fresh.pl_cr_px[0], 'a slot past the last creature is at its start value (-1)');
  assert.equal(r.pl_cr_n.length, MAP_CELLS);
});
