// Unit tests of the step of format 24 to 25 (migrate.mjs) and of the field it adds (record-ease.mjs, lc_gone_tile, the tile an old save's
// bolted Loika walks to): a record round-trips with it, a format 24 text brings every one its start value (no target), and a tile
// below -1 or past the place is refused. Run: node --test src/store/save/migrate-25.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { TILE_KEY } from '../../data/creatures.mjs';
import { PLACE_MAX_H } from '../../data/walk.mjs';

function with_target() {
  const rec = save_new();
  rec.lc_count = 2;
  rec.lc_gone[1] = 1;
  rec.lc_gone_tile[1] = 12 * TILE_KEY + 9;
  return rec;
}

test('a record holding a bolt\'s target reads back as it was written', () => {
  const rec = with_target();
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record, rec);
});

test('a new record has no bolt target', () => {
  assert.ok(save_new().lc_gone_tile.every((tile) => tile === -1));
});

test('a format 24 text: every creature of the list starts with no target', () => {
  const doc = JSON.parse(codec_write(with_target()));
  delete doc.lc_gone_tile;
  doc.format = 24;
  const back = codec_read(JSON.stringify(doc));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual(back.record.lc_gone_tile, save_new().lc_gone_tile);
});

test('a tile no place holds is refused', () => {
  for (const value of [-2, PLACE_MAX_H * TILE_KEY]) {
    const doc = JSON.parse(codec_write(with_target()));
    doc.lc_gone_tile[1] = value;
    assert.equal(codec_read(JSON.stringify(doc)).err, SAVE_ERR_FIELD, 'tile ' + value);
  }
});
