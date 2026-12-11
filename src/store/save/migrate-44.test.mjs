// Unit tests of the step of format 43 to 44 (migrate.mjs): where each cassette is (cas_* of record-map.mjs) round-trips, and a format 43
// text reads with every cassette waiting.
// Run: node --test src/store/save/migrate-44.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { CAS_GROUND, CAS_CARRIED, CAS_WAITS } from '../../data/cassette.mjs';

test('where the cassettes are round-trips', () => {
  const rec = save_new();
  rec.cas_state[0] = CAS_GROUND;
  rec.cas_cell[0] = 215;
  rec.cas_x[0] = 12;
  rec.cas_y[0] = 9;
  rec.cas_state[1] = CAS_CARRIED;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.cas_state[0], back.record.cas_cell[0], back.record.cas_x[0], back.record.cas_y[0]], [CAS_GROUND, 215, 12, 9]);
  assert.equal(back.record.cas_state[1], CAS_CARRIED);
});

test('a format 43 text reads with every cassette waiting and none on a place', () => {
  const doc = JSON.parse(codec_write(save_new()));
  for (const key of ['cas_state', 'cas_cell', 'cas_x', 'cas_y']) delete doc[key];
  doc.format = 43;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.ok(old.record.cas_state.every((state) => state === CAS_WAITS));
  assert.ok(old.record.cas_cell.every((cell) => cell === -1));
});

test('a cassette on a cell the map does not have is refused', () => {
  const rec = save_new();
  rec.cas_state[0] = CAS_GROUND;
  rec.cas_cell[0] = 4000;
  assert.notEqual(codec_read(codec_write(rec)).err, SAVE_OK);
});
