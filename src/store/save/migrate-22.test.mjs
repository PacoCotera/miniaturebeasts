// Unit tests of the step of format 21 to 22 (migrate.mjs) and of the fields the map keeps (record-map.mjs, seen_tile): a record
// round-trips with them, a format 21 text brings every one its start value (no tile, no reading, no day, no fruit, nothing trodden), and a
// value past what a field holds is refused. Run: node --test src/store/save/migrate-22.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT, ROWS_MAX } from '../../data/save-limits.mjs';

const MAP_FIELDS = ['seen_tile', 'pl_tracks', 'pl_tracks_turn', 'pl_seen_day', 'pl_fruit', 'trod_rows'];

function with_map() {
  const rec = save_new();
  rec.seen_tile[87] = 9 * 256 + 3;
  rec.pl_tracks[196] = 0b101;
  rec.pl_tracks_turn[196] = 41;
  rec.pl_seen_day[196] = 40;
  rec.pl_fruit[196] = 7;
  rec.trod_rows[196 * ROWS_MAX + 4] = 0b1100;
  return rec;
}

test('a record holding the map\'s fields reads back as it was written', () => {
  const rec = with_map();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no sighting tile, no day seen, and nothing else', () => {
  const rec = save_new();
  assert.ok(rec.seen_tile.every((tile) => tile === -1));
  assert.ok(rec.pl_seen_day.every((day) => day === -1));
  assert.ok(rec.pl_tracks.every((kinds) => kinds === 0));
  assert.ok(rec.pl_fruit.every((count) => count === 0));
  assert.ok(rec.trod_rows.every((row) => row === 0));
});

test('a format 21 text: every field of the map starts at its start value', () => {
  const doc = JSON.parse(codec_write(with_map()));
  for (const key of MAP_FIELDS) delete doc[key];
  doc.format = 21;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const fresh = save_new();
  for (const key of MAP_FIELDS) assert.deepEqual(back.record[key], fresh[key], key);
});

test('a value no field holds is refused', () => {
  const cases = [['seen_tile', 5, -2], ['pl_tracks', 5, 2 ** 20], ['pl_tracks_turn', 5, -1], ['pl_seen_day', 5, -2], ['pl_fruit', 5, 255]];
  for (const [key, at, value] of cases) {
    const doc = JSON.parse(codec_write(save_new()));
    doc[key] = new Array(at + 1).fill(key === 'seen_tile' || key === 'pl_seen_day' ? -1 : 0);
    doc[key][at] = value;
    assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD, key);
  }
});
