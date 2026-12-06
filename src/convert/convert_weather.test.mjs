// Tests of the converter's weather (rewrite-weather-1): the band, the bank, the flags, the marks and the anchor of an old save, and what goes to the left-out list. Synthetic saves only.
// Run: node --test src/convert/convert_weather.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';

const conv = (o) => save_convert(o, Date.UTC(2026, 11, 1));
const unlisted = (out) => out.dropped.filter((d) => !d.listed).map((d) => d.field);

function with_weather(extra) {
  const s = fix_v10_afoot();
  s.exp.storm = { x: 4.000000000000001, dir: 1, w: 3, v: 0.25, t: 7 };
  s.exp.fog = { x: 5.5, y: 6.25, r: 2.4, dx: 0.0123, dy: -0.0456, at: 20 };
  s.exp.hadStorm = true;
  s.exp.tripStorm = true;
  s.exp.stormCells = { 17: 1, 200: 1 };
  s.day.pend.storm = [17, 33];
  s.regions[0].map.lastPos = 236;
  if (extra) extra(s);
  return s;
}

test('the band, the bank, the flags, the marks and the anchor are carried, the doubles bit for bit', () => {
  const out = conv(with_weather());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.wx_band_on, r.wx_band_dir, r.wx_band_t, r.wx_bank_on, r.wx_bank_at, r.wx_had, r.wx_trip, r.wx_anchor], [1, 1, 7, 1, 20, 1, 1, 236]);
  assert.deepEqual(Array.from(r.wx_d), [4.000000000000001, 5.5, 6.25, 0.0123, -0.0456]);
  const marked = Array.from(r.wx_marks).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(marked, [17, 33, 200]);   // the expedition's marks and the day's pending ones are one list
  assert.deepEqual([r.wx_kept_n, r.wx_kept[0], r.wx_kept[1]], [2, 17, 33]);   // the day's pending ones are also kept in their order: the turn visits them first
  assert.deepEqual(unlisted(out), []);
  for (const f of ['exp.storm', 'exp.fog', 'exp.stormCells', 'exp.hadStorm', 'exp.tripStorm', 'day.pend', 'regions[].map.lastPos']) assert.equal(out.dropped.some((d) => d.field === f), false, f);
});

test('no storm and no bank leave the record at its start values', () => {
  const out = conv(with_weather((s) => { s.exp.storm = null; s.exp.fog = null; s.exp.stormCells = {}; s.day.pend.storm = []; delete s.regions[0].map.lastPos; }));
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.wx_band_on, r.wx_bank_on, r.wx_anchor], [0, 0, -1]);
  assert.equal(r.wx_marks.some((v) => v), false);
});

test('a band of another width or speed and a bank of another radius go to the left-out list', () => {
  const out = conv(with_weather((s) => { s.exp.storm.w = 4; s.exp.storm.v = 0.3; s.exp.fog.r = 3; }));
  assert.equal(out.err, SAVE_OK);
  for (const f of ['exp.storm.w', 'exp.storm.v', 'exp.fog.r']) assert.equal(out.dropped.some((d) => d.field === f && d.count === 1 && d.listed === 1), true, f);
});

test('the strikes are carried now (convert_strike.mjs): none of their fields is listed as dropped', () => {
  const out = conv(with_weather((s) => { s.exp.stray = { at: 3, scope: 'map', cell: 5, x: 0, y: 0 }; s.exp.mstrike = { c: 5, at: 4 }; }));
  assert.equal(out.err, SAVE_OK);
  for (const f of ['exp.stray', 'exp.mstrike']) assert.equal(out.dropped.some((d) => d.field.startsWith(f)), false, f);
  assert.deepEqual(unlisted(out), []);
});

test('the trail he walked is carried (format 29): the expedition\'s cells one bit, the day\'s pending ones the other, an entry that is no cell is counted', () => {
  const out = conv(with_weather((s) => { s.exp.trail = [236, 220, 220]; s.day.pend.trail = [220, 15, 9999]; }));
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.wx_trail[236], r.wx_trail[220], r.wx_trail[15], r.wx_trail[0]], [1, 3, 2, 0]);
  assert.equal(out.dropped.some((d) => d.field === 'day.pend.trail (an entry that is not a cell)' && d.count === 1), true);
  for (const f of ['exp.trail', 'day.pend.trail']) assert.equal(out.dropped.some((d) => d.field === f), false, f);
});

test('where the last turn said the storm was is carried (format 33): the place the words name, none for null, a phrase no word names is counted', () => {
  const said = conv(with_weather((s) => { s.regions[0].map.lastStorm = 'by the river'; }));
  assert.equal(said.err, SAVE_OK);
  assert.equal(said.record.wx_last_storm, 5);
  assert.equal(said.dropped.some((d) => d.field.startsWith('regions[].map.lastStorm')), false);
  assert.equal(conv(with_weather((s) => { s.regions[0].map.lastStorm = null; })).record.wx_last_storm, 0);
  const odd = conv(with_weather((s) => { s.regions[0].map.lastStorm = 'over the hill'; }));
  assert.equal(odd.record.wx_last_storm, 0);
  assert.equal(odd.dropped.some((d) => d.field === 'regions[].map.lastStorm (a place the words do not name)' && d.count === 1), true);
});
