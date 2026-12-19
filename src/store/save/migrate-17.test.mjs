// Unit tests of the step of format 16 to 17 (migrate.mjs) and of what the codec holds of the Log, her met rows and her last sightings
// (record-pages.mjs): a record round-trips, a format 16 text reads as 17
// with all of it empty, and a text with a code the game has no word for, a count over its list or a cell off the map is refused. Run:
// node --test src/store/save/migrate-17.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { pages_new } from './record-pages.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE, SAVE_FORMAT, MAP_CELLS, CR_MAX } from '../../data/save-limits.mjs';
import { BOOK_MAX, BOOK_MET, BOOK_FED, BOOK_LIES, FROM_WEST } from '../../data/log.mjs';
import { ID_MAX } from '../../data/night.mjs';

function with_pages() {
  const rec = save_new();
  rec.book_n = 2;
  [rec.book_kind[0], rec.book_day[0], rec.book_turn[0], rec.book_part[0], rec.book_land[0], rec.book_from[0], rec.book_who[0]] = [BOOK_MET, 3, 9, 2, 1, 4, 87];
  [rec.book_kind[1], rec.book_day[1], rec.book_turn[1], rec.book_part[1], rec.book_land[1], rec.book_from[1], rec.book_who[1]] = [BOOK_FED, 3, 10, 3, 0, 0, 87];
  [rec.her_day[87], rec.her_turn[87], rec.her_part[87], rec.her_land[87], rec.her_from[87]] = [3, 9, 2, 1, 4];
  [rec.seen_cell[87], rec.seen_turn[87]] = [196, 12];
  return rec;
}

const text_of = (change) => {
  const doc = JSON.parse(codec_write(with_pages()));
  change(doc);
  return JSON.stringify(doc);
};

test('a format 17 record holding rows, a met row and a sighting reads back as it was written', () => {
  const rec = with_pages();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record holds no row, nobody met and nobody seen', () => {
  const rec = save_new();
  assert.equal(rec.book_n, 0);
  assert.ok(rec.her_day.every((v) => v === 0));
  assert.ok(rec.seen_cell.every((c) => c === -1));
});

test('a format 16 text, which held none of the fields, reads with them at their start values, brought to the current format', () => {
  const doc = JSON.parse(codec_write(with_pages()));
  for (const k of Object.keys(pages_new())) delete doc[k];
  doc.format = 16;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual({ ...back.record, ...pages_new() }, back.record);
  assert.equal(back.record.book_n, 0);
  assert.equal(back.record.seen_cell[87], -1);
});

test('a code the game has no word for is refused: a kind, a part of day, a land, a flag, in a row or on her page', () => {
  assert.equal(codec_read(text_of((d) => { d.book_kind[0] = BOOK_LIES + 1; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.book_part[1] = 6; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.book_land[0] = 6; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.book_from[0] = FROM_WEST + 1; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.her_part[87] = 6; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.her_land[87] = 6; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.her_from[87] = 5; })).err, SAVE_ERR_FIELD);
});

test('a row past the count is not looked at; a count past the list is refused', () => {
  assert.equal(codec_read(text_of((d) => { d.book_kind = d.book_kind.slice(0, 2).concat([200, 200]); })).err, SAVE_OK);
  assert.equal(codec_read(text_of((d) => { d.book_n = BOOK_MAX + 1; })).err, SAVE_ERR_SIZE);
  assert.equal(codec_read(text_of((d) => { d.book_n = -1; })).err, SAVE_ERR_SIZE);
});

test('a last sighting in a cell off the map, or a list longer than her room, is refused', () => {
  assert.equal(codec_read(text_of((d) => { d.seen_cell[3] = MAP_CELLS; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.seen_cell[3] = -2; })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_of((d) => { d.her_day = new Array(ID_MAX + 1).fill(0); })).err, SAVE_ERR_SIZE);
  assert.equal(ID_MAX, CR_MAX + 1);   // a place for every id of the realm's list, ids from 1
});
