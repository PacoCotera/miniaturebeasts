// Unit tests of the step of format 29 to 30 (migrate.mjs) and of the field it adds (record-pages.mjs, keep_cell, the place her haunts lie
// in): a record round-trips with a haunt's place, a format 29 text puts each kept haunt where its Loika was last seen.
// Run: node --test src/store/save/migrate-30.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { HINT_BED } from '../../data/diet.mjs';
import { DAY_PART_N, PART_NIGHT } from '../../data/day.mjs';

function as_29(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.keep_cell;
  delete doc.pl_kinds;
  doc.format = 29;
  return JSON.stringify(doc);
}

test('a record with a haunt\'s place round-trips', () => {
  const rec = save_new();
  rec.keep_cell[12] = 40;
  rec.pl_kinds[40] = 0b101;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.keep_cell[12], 40);
  assert.equal(back.record.pl_kinds[40], 0b101);
  assert.deepEqual(back.record, rec);
});

test('a new record keeps no haunt anywhere and has seen no kind in any place', () => {
  assert.equal(save_new().keep_cell.every((cell) => cell === -1), true);
  assert.equal(save_new().pl_kinds.every((kinds) => kinds === 0), true);
});

test('a kinds list with a bit past the kinds the game has is refused', () => {
  const rec = save_new();
  rec.pl_kinds[3] = 2 ** 20;
  assert.notEqual(codec_read(codec_write(rec)).err, SAVE_OK);
});

test('a format 29 text puts a kept haunt where she was last seen, and leaves a Loika with none alone', () => {
  const rec = save_new();
  rec.her_keep_k[12 * DAY_PART_N + PART_NIGHT] = HINT_BED;
  rec.seen_cell[12] = 40;
  rec.seen_cell[13] = 41;
  const back = codec_read(as_29(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.keep_cell[12], 40);
  assert.equal(back.record.keep_cell[13], -1);
});
