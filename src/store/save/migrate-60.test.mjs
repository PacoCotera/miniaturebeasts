// Unit tests of the step of format 59 to 60 (migrate.mjs): the cassettes are 48 numbers, each with its owner, land and spot, cassette_* of
// record-map.mjs. A format 59 text, with its six cassettes, reads with the Loika's block as it was: owner -1, land Meadows, spot 0.
// Run: node --test src/store/save/migrate-60.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { LAND_MEADOWS } from '../../data/hold.mjs';
import { CASSETTE_GROUND, CASSETTE_CARRIED, CASSETTE_MAX } from '../../data/cassette.mjs';
import { CASSETTE_SPOT_STOPS, CASSETTE_SPOT_STONE, CASSETTE_BLOCK_SP } from '../../data/cassette-kinds.mjs';
import { CASSETTE_BLOCK } from '../../data/cassette.mjs';
import { game_new } from '../../state/game.mjs';
import { cassette_at } from '../../state/cassette.mjs';
import { load_map } from '../../state/restore-map.mjs';
import { cassette_place } from '../../ui/cassette-lines.mjs';

test('owner, land and spot of an Untuva\'s cassette round-trip, in her kind\'s block', () => {
  const rec = save_new();
  assert.equal(rec.cassette_state.length, CASSETTE_MAX);
  rec.cassette_state[6] = CASSETTE_GROUND;
  rec.cassette_cell[6] = 215;
  rec.cassette_x[6] = 12;
  rec.cassette_y[6] = 9;
  rec.cassette_owner[6] = 311;
  rec.cassette_land[6] = 14;
  rec.cassette_by[6] = CASSETTE_SPOT_STOPS << 6 | 30;   // her name's place 30, where she stops
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const at = (key) => back.record[key][6];
  const keys = ['cassette_state', 'cassette_cell', 'cassette_x', 'cassette_y', 'cassette_owner', 'cassette_land', 'cassette_by'];
  assert.deepEqual(keys.map(at), [CASSETTE_GROUND, 215, 12, 9, 311, 14, CASSETTE_SPOT_STOPS << 6 | 30]);
});

test('a format 59 text with a Loika cassette on the ground and one in the satchel reads as it was: Meadows, no owner', () => {
  const rec = save_new();
  rec.cassette_state[0] = CASSETTE_GROUND;
  rec.cassette_cell[0] = 40;
  rec.cassette_x[0] = 3;
  rec.cassette_y[0] = 4;
  rec.cassette_state[1] = CASSETTE_CARRIED;
  const doc = JSON.parse(codec_write(rec));
  for (const key of ['cassette_owner', 'cassette_land', 'cassette_by']) delete doc[key];
  doc.format = 59;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.deepEqual([old.record.cassette_state[0], old.record.cassette_cell[0], old.record.cassette_x[0], old.record.cassette_y[0]],
    [CASSETTE_GROUND, 40, 3, 4]);
  assert.equal(old.record.cassette_state[1], CASSETTE_CARRIED);
  assert.ok(old.record.cassette_owner.every((owner) => owner === -1));
  assert.ok(old.record.cassette_land.every((land) => land === LAND_MEADOWS));
});

test('a Tuikis\'s stone cassette (spot 2, the byte past 127) lying and one in the satchel round-trip: the save opens', () => {
  const rec = save_new();
  rec.cassette_state[3] = CASSETTE_GROUND;
  rec.cassette_cell[3] = 10;
  rec.cassette_owner[3] = 5;
  rec.cassette_by[3] = CASSETTE_SPOT_STONE << 6 | 63;   // the largest name place, by her stone
  rec.cassette_state[4] = CASSETTE_CARRIED;
  rec.cassette_by[4] = CASSETTE_SPOT_STONE << 6 | 7;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual([back.record.cassette_state[3], back.record.cassette_by[3]], [CASSETTE_GROUND, CASSETTE_SPOT_STONE << 6 | 63]);
  assert.deepEqual([back.record.cassette_state[4], back.record.cassette_by[4]], [CASSETTE_CARRIED, CASSETTE_SPOT_STONE << 6 | 7]);
});

test('a reload in the middle of a visit: each kind\'s lying cassette is where it was, by the same place and owner, and its card and visit are not kept', () => {
  const rec = save_new();
  const kinds = CASSETTE_BLOCK_SP.length;
  for (let block = 0; block < kinds; block++) {
    const k = block * CASSETTE_BLOCK;
    rec.cassette_state[k] = CASSETTE_GROUND;
    rec.cassette_cell[k] = 20 + block;
    rec.cassette_x[k] = 3 + block;
    rec.cassette_y[k] = 30 + block;
    rec.cassette_owner[k] = 100 + block;
    rec.cassette_land[k] = LAND_MEADOWS;
    rec.cassette_by[k] = (block === 1 ? CASSETTE_SPOT_STOPS : block === 6 ? CASSETTE_SPOT_STONE : 0) << 6 | (block + 1);
  }
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const game = game_new();
  game.cassette.count = CASSETTE_MAX;   // the realm's set is handed in by the platform at every start
  load_map(back.record, game);
  for (let block = 0; block < kinds; block++) {
    const k = block * CASSETTE_BLOCK;
    assert.equal(cassette_at(game.cassette, LAND_MEADOWS, 20 + block, 3 + block, 30 + block), k, 'kind ' + block + ' lies where it was');
    assert.equal(game.cassette.owner[k], 100 + block);
    assert.equal(game.cassette.by[k], rec.cassette_by[k]);
    assert.equal(cassette_place(game.cassette, k), cassette_place(Object.assign(game_new().cassette, {
      by: rec.cassette_by, owner: rec.cassette_owner }), k), 'the place line is the same');
  }
  assert.equal(game.cassette.card, -1);
  assert.equal(game.cassette.visit, -1);
});
