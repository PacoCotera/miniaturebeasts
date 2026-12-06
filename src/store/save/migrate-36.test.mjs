// Unit tests of the step of format 35 to 36 (migrate.mjs) and of the two fields it adds (record-pages.mjs): last_tile, the tile a Loika was
// last seen on, kept when she leaves it, and her_follow, the Loika the goal follows. A record round-trips with them; a format 35 text reads
// with its sightings' tiles as the arrow's tiles and with no Loika followed.
// Run: node --test src/store/save/migrate-36.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';

function as_35(rec) {
  const doc = JSON.parse(codec_write(rec));
  delete doc.last_tile;
  delete doc.her_follow;
  doc.format = 35;
  return JSON.stringify(doc);
}

test('a record with a last tile and a followed Loika round-trips', () => {
  const rec = save_new();
  rec.last_tile[7] = 9 * 256 + 12;
  rec.her_follow[0] = 7;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no last tile and follows nobody', () => {
  const rec = save_new();
  assert.ok(rec.last_tile.every((tile) => tile === -1));
  assert.equal(rec.her_follow[0], -1);
});

test('a format 35 text reads with the map mark\'s tile as the sighting\'s, and follows nobody', () => {
  const rec = save_new();
  rec.seen_cell[3] = 40;
  rec.seen_tile[3] = 5 * 256 + 6;
  rec.seen_cell[4] = 41;   // a sighting the map dropped: no tile
  const back = codec_read(as_35(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.equal(back.record.last_tile[3], 5 * 256 + 6);
  assert.equal(back.record.last_tile[4], -1);
  assert.equal(back.record.her_follow[0], -1);
});

test('a followed Loika past the table is refused', () => {
  const doc = JSON.parse(codec_write(save_new()));
  doc.her_follow = [100000];
  assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD);
});
