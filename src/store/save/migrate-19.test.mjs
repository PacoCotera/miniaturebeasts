// Unit tests of the step of format 18 to 19 (migrate.mjs) and of where she keeps in the codec (record-pages.mjs her_keep_*, book_when,
// record-habit.mjs night_read): a record round-trips with them,
// a format 18 text opens with none of them, and a value past what the game has a word for is refused. Run: node --test
// src/store/save/migrate-19.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { DAY_PART_N } from '../../data/day.mjs';
import { HINT_REED, HINT_BED, HINT_STONES } from '../../data/diet.mjs';
import { ID_MAX } from '../../data/night.mjs';
import { BOOK_PRINTS, LOG_NOTE_MAX } from '../../data/log.mjs';

const NEW_LISTS = ['her_keep_x', 'her_keep_y', 'her_keep_k', 'book_when', 'night_read_n', 'night_read_id', 'night_read_x', 'night_read_y'];

function with_prints() {
  const rec = save_new();
  rec.her_keep_x[74 * DAY_PART_N + 1] = 12;
  rec.her_keep_y[74 * DAY_PART_N + 1] = 5;
  rec.her_keep_k[74 * DAY_PART_N + 1] = HINT_REED;
  rec.her_keep_k[74 * DAY_PART_N + 4] = HINT_BED;
  rec.book_n = 1;
  rec.book_kind[0] = BOOK_PRINTS;
  rec.book_who[0] = 74;
  rec.book_when[0] = 8;
  rec.night_read_n = 1;
  rec.night_read_id[0] = 74;
  rec.night_read_x[0] = 5;
  rec.night_read_y[0] = 9;
  return rec;
}

test('a record holding where she keeps, a prints row and the day\'s prints read reads back as it was written', () => {
  const rec = with_prints();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a format 18 text opens with nobody read keeping a haunt, no prints row time and none read today', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const key of NEW_LISTS) delete doc[key];
  doc.format = 18;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const fresh = save_new();
  for (const key of NEW_LISTS) assert.deepEqual(back.record[key], fresh[key], key);
});

test('a haunt of no kind the game names, a prints time past the day\'s parts and a read by a Loika the table lacks are refused', () => {
  for (const [key, at, value] of [['her_keep_k', 3, HINT_STONES + 1], ['night_read_id', 0, ID_MAX], ['book_when', 0, LOG_NOTE_MAX + 1]]) {
    const doc = JSON.parse(codec_write(with_prints()));
    doc[key][at] = value;
    assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD, key);
  }
});
