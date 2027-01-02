// (Format 63 to 64 is at the end: night_earned, what he did with each named one for good.)
// Unit tests of the step of format 60 to 61 (migrate.mjs): a crate keeps the cassettes sealed in it, bay_cass_n and bay_cass, and the report
// keeps their count, rep_cass (record.mjs). A format 60 text reads with none, and a cassette state of sealed is a value the reader takes.
// Run: node --test src/store/save/migrate-61.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';
import { CASSETTE_SEALED, CASSETTE_CRATE_MAX } from '../../data/cassette.mjs';
import { EARNED_FED, EARNED_SETTLED } from '../../data/night.mjs';
import { DAY_PLAYED, DAY_LOST, CW_DRAWN } from '../../data/habit.mjs';

test('the cassettes sealed in a crate and in the report round-trip, with the state sealed', () => {
  const rec = save_new();
  rec.bay_n = 2;
  rec.bay_cass_n[1] = 3;
  rec.bay_cass.set([4, 9, 47], CASSETTE_CRATE_MAX);
  rec.rep_cass = 3;
  rec.cassette_state[4] = CASSETTE_SEALED;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.bay_cass_n[0], back.record.bay_cass_n[1], back.record.rep_cass], [0, 3, 3]);
  assert.deepEqual(Array.from(back.record.bay_cass.slice(CASSETTE_CRATE_MAX, CASSETTE_CRATE_MAX + 3)), [4, 9, 47]);
  assert.equal(back.record.cassette_state[4], CASSETTE_SEALED);
});

test('a format 60 text reads as it was: no crate holds a cassette, the report none', () => {
  const rec = save_new();
  rec.bay_n = 1;
  const doc = JSON.parse(codec_write(rec));
  for (const key of ['bay_cass_n', 'bay_cass', 'rep_cass']) delete doc[key];
  doc.format = 60;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.equal(old.record.bay_n, 1);
  assert.ok(old.record.bay_cass_n.every((count) => count === 0) && old.record.bay_cass.every((no) => no === 0));
  assert.equal(old.record.rep_cass, 0);
});

// The step of format 63 to 64: night_earned, what he did with each named one for good (EARNED_* bits). Older texts start every one at 0.
test('what he did with a named one round-trips, and a format 63 text reads with every one at 0', () => {
  const rec = save_new();
  rec.night_earned[3] = 1 | 4;
  rec.night_earned[9] = 2;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual([back.record.night_earned[3], back.record.night_earned[9], back.record.night_earned[4]], [5, 2, 0]);
  const doc = JSON.parse(codec_write(rec));
  delete doc.night_earned;
  doc.format = 63;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.ok(old.record.night_earned.every((bits) => bits === 0));
});

// The same step reads today's acts of a format 63 text: the named one fed today starts FED, the one whose calm played today SETTLED (an
// Untuva's byte of that record is her round's, with no calm window, so it does not count), the one she follows now nothing, all else 0.
test('a format 63 text starts the named ones fed or settled today with that bit, and no one else', () => {
  const rec = save_new();
  rec.named_count = 6;
  rec.named_id.set([3, 9, 4, 5, 6, 8]);
  rec.night_fed_count = 2;
  rec.night_fed_id.set([3, 77]);   // 77 is fed but not named
  rec.night_calmed[9] = DAY_PLAYED;
  rec.night_calm_win[9] = CW_DRAWN;
  rec.night_calmed[6] = DAY_LOST;
  rec.night_calm_win[6] = CW_DRAWN;
  rec.night_calmed[4] = 1;   // an Untuva's round (ROUND_MORNING), no calm window
  rec.her_follow[0] = 5;
  const doc = JSON.parse(codec_write(rec));
  delete doc.night_earned;
  doc.format = 63;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  const got = [3, 9, 4, 5, 6, 8, 77].map((id) => old.record.night_earned[id]);
  assert.deepEqual(got, [EARNED_FED, EARNED_SETTLED, 0, 0, 0, 0, 0]);
});

test('a byte of night_earned above the three bits is refused', () => {
  const rec = save_new();
  rec.night_earned[3] = 8;
  assert.notEqual(codec_read(codec_write(rec)).err, SAVE_OK);
});
