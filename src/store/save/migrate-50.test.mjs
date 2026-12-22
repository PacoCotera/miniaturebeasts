// Unit tests of the step of format 49 to 50 (migrate_49_to_50): the one land's three numbers become the list of open lands.
// Run: node --test src/store/save/migrate-50.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';
import { LAND_MEADOWS } from '../../data/hold.mjs';

function text_49(fields) {
  const doc = JSON.parse(codec_write(save_new()));
  for (const key of ['land_n', 'land_slot', 'land_opened', 'land_played', 'land_now']) delete doc[key];
  Object.assign(doc, { region_slot_x: 2, region_slot_y: 2, region_turn_seen: 0 }, fields);
  doc.format = 49;
  return JSON.stringify(doc);
}

test('a new game holds one land, the Meadows, opened at turn 0', () => {
  const rec = save_new();
  assert.equal(rec.land_n, 1);
  assert.equal(rec.land_slot[0], LAND_MEADOWS);
  assert.equal(rec.land_opened[0], 0);
  assert.equal(rec.land_now, 0);
  assert.equal('region_slot_x' in rec, false);
});

test('a format 49 land at across 3, down 1, seen at turn 40 reads as one row: slot 8, played 40', () => {
  const back = codec_read(text_49({ region_slot_x: 3, region_slot_y: 1, region_turn_seen: 40 }));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.land_n, 1);
  assert.deepEqual(Array.from(back.record.land_slot.subarray(0, 2)), [8, 0]);
  assert.deepEqual(Array.from(back.record.land_opened.subarray(0, 2)), [0, 0]);
  assert.deepEqual(Array.from(back.record.land_played.subarray(0, 2)), [40, 0]);
  assert.equal(back.record.land_now, 0);
});

test('a format 49 text with the three numbers at the start values reads as the Meadows', () => {
  const back = codec_read(text_49({}));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.land_slot[0], LAND_MEADOWS);
});

test('a format 49 slot past the atlas is refused', () => {
  assert.equal(codec_read(text_49({ region_slot_x: 5 })).err, SAVE_ERR_FIELD);
});

test('a format 50 text keeps its list of lands and round-trips', () => {
  const rec = save_new();
  rec.land_n = 2; rec.land_slot[1] = 7; rec.land_opened[1] = 90; rec.land_played[1] = 95; rec.land_now = 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual(Array.from(back.record.land_slot.subarray(0, 3)), [12, 7, 0]);
  assert.equal(back.record.land_now, 1);
  assert.equal(back.record.land_played[1], 95);
});

test('a land in play that is not in the list is refused', () => {
  const doc = JSON.parse(codec_write(save_new()));
  doc.land_now = 1;
  assert.notEqual(codec_read(JSON.stringify(doc)).err, SAVE_OK);
});
