// Unit tests of the step of format 19 to 20 (migrate.mjs) and of the fields of noting a habit (record-habit.mjs night_hab_rec, night_noted,
// pl_cr_hab_notes, lc_hab_notes): a record round-trips with them, a format 19 text brings her sleep card's night_sleep_got to the sleep byte
// of her habit record, and a value past what a field holds is refused. Run: node --test src/store/save/migrate-20.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_N, GOT_COAT, GOT_FACE, GOT_PLACE, REC_NOTED, REC_KEPT, NOTED_STILL, NOTED_SIGHT, RANGE_NEAR,
} from '../../data/habit.mjs';
import { ID_MAX } from '../../data/night.mjs';

function with_notes() {
  const rec = save_new();
  rec.night_hab_rec[52 * HAB_N + HAB_NONE] = GOT_FACE | REC_NOTED;
  rec.night_hab_rec[52 * HAB_N + HAB_CALM] = REC_KEPT;
  rec.night_hab_rec[52 * HAB_N + HAB_SLEEP] = GOT_COAT | GOT_PLACE;
  rec.night_noted[52] = (1 << (NOTED_STILL + RANGE_NEAR)) | (1 << NOTED_SIGHT);
  rec.pl_cr_hab_notes[3] = 1 << RANGE_NEAR;
  rec.lc_hab_notes[2] = 1 << RANGE_NEAR;
  return rec;
}

test('a record holding her habit records, the day\'s notes and the ranges noted of a play reads back as it was written', () => {
  const rec = with_notes();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a format 19 text: her sleep card\'s learnt bits are the sleep byte of her habit record; nothing else is noted', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const key of ['night_hab_rec', 'night_noted', 'pl_cr_hab_notes', 'lc_hab_notes']) delete doc[key];
  doc.night_sleep_got = new Array(ID_MAX).fill(0);
  doc.night_sleep_got[94] = GOT_COAT | GOT_PLACE;
  doc.night_sleep_got[3] = GOT_FACE;
  doc.format = 19;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.deepEqual([r.night_hab_rec[94 * HAB_N + HAB_SLEEP], r.night_hab_rec[3 * HAB_N + HAB_SLEEP]], [GOT_COAT | GOT_PLACE, GOT_FACE]);
  assert.equal(r.night_hab_rec.reduce((a, v) => a + v, 0), GOT_COAT + GOT_PLACE + GOT_FACE, 'no other byte is set');
  assert.equal(r.night_noted.every((v) => v === 0) && r.pl_cr_hab_notes.every((v) => v === 0) && r.lc_hab_notes.every((v) => v === 0), true);
});

test('a bit no habit record, day\'s note or range holds is refused; a sleep card past the three bits is refused in a format 19 text', () => {
  for (const [key, at, value] of [['night_hab_rec', 5, 128], ['night_noted', 5, 128], ['pl_cr_hab_notes', 5, 8], ['lc_hab_notes', 5, 8]]) {
    const doc = JSON.parse(codec_write(with_notes()));
    doc[key][at] = value;
    assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD, key);
  }
  const doc = JSON.parse(codec_write(save_new()));
  doc.night_sleep_got = new Array(ID_MAX).fill(0);
  doc.night_sleep_got[1] = 8;
  doc.format = 19;
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
