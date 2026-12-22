// The save's parts of a land: put the land in play away and bring another in (store/save/lands.mjs).
// Run: node --test src/store/save/lands.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read, codec_unpack } from './codec.mjs';
import { land_put_away, land_bring_in, land_set_out } from './lands.mjs';
import { SAVE_LAND, SAVE_LAND_DAY, SAVE_LAND_EXP } from '../../data/save-lands.mjs';
import { TRAIL_THIS, TRAIL_KEPT } from '../../data/weather.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_BROKEN } from '../../data/save-limits.mjs';

const CAUSE = 133;   // the place he came in by in these tests

// A record whose land fields hold something: the first, the fourth and the last value of every list, and every number, at 1 (a value every
// list and code of the record takes).
function walked() {
  const rec = save_new();
  rec.land_n = 2;
  rec.land_slot[1] = 13;
  for (const key of SAVE_LAND) {
    const value = rec[key];
    if (ArrayBuffer.isView(value) || Array.isArray(value)) {
      if (typeof value[0] === 'string') continue;
      for (const at of [0, 3, value.length - 1]) value[at] = 1;
    } else rec[key] = 1;
  }
  rec.exp_n = 4;
  rec.turn = 9;
  land_set_out(rec);
  return rec;
}

// The record's fields as plain lists, for a comparison.
function plain(rec, keys) {
  const out = {};
  for (const key of keys) out[key] = ArrayBuffer.isView(rec[key]) || Array.isArray(rec[key]) ? Array.from(rec[key]) : rec[key];
  return out;
}

test('put the Meadows away and bring them back: every field equal', () => {
  const rec = walked();
  const before = plain(rec, Object.keys(rec));
  assert.equal(land_put_away(rec, 0b101), SAVE_OK);
  assert.notEqual(rec.land_away[0], '');
  assert.deepEqual(plain(rec, SAVE_LAND), plain(save_new(), SAVE_LAND), 'a land put away leaves its fields at their start values');
  assert.equal(land_bring_in(rec, 0, CAUSE), SAVE_ERR_FIELD, 'the row in play is not brought in');
  rec.land_now = 1;   // (the crossing opens and enters the second land; here it stands in)
  rec.land_away[1] = '';
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  assert.equal(land_bring_in(rec, 0, CAUSE), SAVE_OK);
  const after = plain(rec, Object.keys(rec));
  for (const key of ['land_away', 'land_places', 'land_grounds', 'land_played', 'land_now', 'land_walked', 'land_exp']) { before[key] = after[key]; }
  assert.deepEqual(after, before);
});

test('a second land comes in from the start values, then the first comes back: equal', () => {
  const rec = walked();
  const first = plain(rec, SAVE_LAND);
  assert.equal(land_put_away(rec, 0b11), SAVE_OK);
  assert.equal(land_bring_in(rec, 1, CAUSE), SAVE_OK);
  assert.equal(rec.land_now, 1);
  assert.equal(rec.land_away[1], '');
  const start = plain(save_new(), SAVE_LAND);
  const second = plain(rec, SAVE_LAND);
  for (const key of SAVE_LAND) {
    if (key === 'exp_start' || key === 'wx_trail') continue;   // the place he came in by (the next test)
    assert.deepEqual(second[key], start[key], key);
  }
  rec.pl_exp_in[7] = 1;   // something is done in it
  assert.equal(land_put_away(rec, 0b1000), SAVE_OK);
  assert.equal(rec.land_places[1], 1);
  assert.equal(rec.land_grounds[1], 0b1000);
  assert.equal(land_bring_in(rec, 0, 0), SAVE_OK);
  assert.deepEqual(plain(rec, SAVE_LAND), first);
  assert.equal(rec.land_places[0], 3, 'the first land\'s places entered: the three it held');
  assert.equal(rec.land_grounds[0], 0b11);
});

test('a land new to the expedition has its expedition\'s fields made new: his start is where he came in, his trail begins there', () => {
  const rec = walked();
  rec.wx_trail[20] = TRAIL_THIS | TRAIL_KEPT;
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  assert.equal(land_bring_in(rec, 1, CAUSE), SAVE_OK);
  assert.equal(rec.exp_start, CAUSE);
  assert.equal(rec.wx_trail[CAUSE], TRAIL_THIS);
  assert.equal(rec.land_walked[1], 1);
  assert.equal(rec.land_exp[1], 4);
  // the first land again, in a new expedition: its fields are made new, and what it
  // had entered is what it had entered at the last walk's end
  rec.pl_exp_in[7] = 1;
  rec.wx_trail[7] = TRAIL_THIS | TRAIL_KEPT;
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  rec.exp_n = 5;
  land_set_out(rec);   // an expedition begins: only the land in play is walked on it
  assert.deepEqual(Array.from(rec.land_walked.subarray(0, 2)), [0, 1]);
  assert.equal(land_bring_in(rec, 0, 88), SAVE_OK);
  const start = plain(save_new(), SAVE_LAND_EXP);
  const now = plain(rec, SAVE_LAND_EXP);
  for (const key of SAVE_LAND_EXP) {
    if (['exp_start', 'wx_trail', 'pl_last_in'].includes(key)) continue;
    assert.deepEqual(now[key], start[key], key);
  }
  assert.equal(rec.exp_start, 88);
  assert.equal(rec.wx_trail[88], TRAIL_THIS);
  assert.equal(rec.wx_trail[20] & TRAIL_KEPT, TRAIL_KEPT, 'the day\'s trail bit stays');
  assert.equal(rec.wx_trail[20] & TRAIL_THIS, 0, 'this expedition\'s trail bit is cleared');
  assert.equal(rec.pl_last_in[0], 1);
  assert.equal(rec.land_exp[0], 5);
});

test('a land put away before a night has its day\'s fields cleared when it comes in after one, and not when no night passed', () => {
  for (const night of [false, true]) {
    const rec = walked();
    rec.wx_trail[30] = TRAIL_KEPT | TRAIL_THIS;
    assert.equal(land_put_away(rec, 0), SAVE_OK);
    assert.equal(land_bring_in(rec, 1, CAUSE), SAVE_OK);
    assert.equal(land_put_away(rec, 0), SAVE_OK);
    if (night) rec.turn += 1;
    assert.equal(land_bring_in(rec, 0, CAUSE), SAVE_OK);
    const start = plain(save_new(), SAVE_LAND_DAY);
    const now = plain(rec, SAVE_LAND_DAY);
    for (const key of SAVE_LAND_DAY) {
      if (night) assert.deepEqual(now[key], start[key], key);
      else assert.notDeepEqual(now[key], start[key], key);
    }
    assert.equal((rec.wx_trail[30] & TRAIL_KEPT) !== 0, !night, 'the day\'s trail bit goes with the night');
    assert.equal(rec.wx_trail[30] & TRAIL_THIS, TRAIL_THIS, 'the expedition\'s stays: it was walked on this expedition');
  }
});

test('a land put away is one text inside the save: the whole save writes and reads back with it, and a land of the first is kept', () => {
  const rec = walked();
  assert.equal(land_put_away(rec, 7), SAVE_OK);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.land_away[0], rec.land_away[0]);
  assert.deepEqual(plain(back.record, Object.keys(rec)), plain(rec, Object.keys(rec)));
  assert.equal(land_bring_in(back.record, 1, CAUSE), SAVE_OK);
  assert.equal(land_put_away(back.record, 0), SAVE_OK);
  assert.equal(land_bring_in(back.record, 0, CAUSE), SAVE_OK);
});

test('a land put away that cannot be read refuses only its own step: the save loads and nothing changes', () => {
  const rec = walked();
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  const good = rec.land_away[0];
  const BAD = ['not json', '{"format":51,"turn":3}', '{"format":51,"tile_count":99999}', '{"format":2}', '{"format":51,"rev":[300]}'];
  for (const bad of BAD) {
    rec.land_away[0] = bad;
    assert.equal(codec_read(codec_write(rec)).err, SAVE_OK, 'the save itself loads: ' + bad);
    const into = save_new();
    into.exp_start = 5;
    assert.notEqual(codec_unpack(bad, SAVE_LAND, into), SAVE_OK, bad);
    assert.equal(into.exp_start, 5, 'nothing of the record changed');
  }
  rec.land_away[0] = good;
  assert.equal(codec_read(codec_write(rec)).err, SAVE_OK);
  assert.equal(codec_unpack('not json', SAVE_LAND, save_new()), SAVE_ERR_BROKEN);
});

test('Meadows, Cliffs, back on one expedition keeps the Meadows\' reach, trodden rows and start', () => {
  const rec = walked();
  rec.land_walked[0] = 0;   // what a save from format 50 holds: the put-away marks the land walked
  const before = plain(rec, SAVE_LAND_EXP);
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  assert.equal(land_bring_in(rec, 1, CAUSE), SAVE_OK);
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  assert.equal(land_bring_in(rec, 0, CAUSE), SAVE_OK);
  assert.deepEqual(plain(rec, SAVE_LAND_EXP), before);
});

test('a land cannot be put away twice, and none comes in while the land in play is still in the record', () => {
  const rec = walked();
  assert.equal(land_bring_in(rec, 1, CAUSE), SAVE_ERR_FIELD);
  assert.equal(land_put_away(rec, 0), SAVE_OK);
  assert.equal(land_put_away(rec, 0), SAVE_ERR_FIELD);
  assert.equal(land_bring_in(rec, 5, CAUSE), SAVE_ERR_FIELD, 'a row the list does not hold');
  assert.equal(land_bring_in(rec, 1, 320), SAVE_ERR_FIELD, 'a place the map does not hold');
});
