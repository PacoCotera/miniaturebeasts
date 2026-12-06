// Unit test of the weather's save: the band, the bank, the marks, the flag and the anchor go through the codec and back, the doubles bit for bit; a record of format 6 reads with none.
// Run: node --test src/state/restore-weather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import { weather_band_set, weather_band_move, weather_bank_set, weather_mark, weather_trip_set, weather_set_anchor } from './weather.mjs';
import { load_weather, write_weather } from './restore-weather.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';

test('the weather goes through the codec and back, the doubles bit for bit', () => {
  const g = game_new();
  weather_band_set(g.weather, 3, 1, 0);
  for (let i = 0; i < 5; i++) weather_band_move(g.weather, 0.2, 1);
  weather_bank_set(g.weather, { x: 2.5, y: 12.5, dx: (0.3568523288704455 - 0.5) * 0.16, dy: (0.08095014747232199 - 0.5) * 0.16, at: 25 });
  weather_mark(g.weather, 17);
  weather_mark(g.weather, 300);
  weather_trip_set(g.weather);
  weather_set_anchor(g.weather, 99);
  const rec = save_new();
  write_weather(rec, g);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const h = game_new();
  load_weather(back.record, h);
  assert.deepEqual(h.weather, g.weather);
  assert.equal(h.weather.values[0], 4.000000000000001);
});

test('a record of format 6 has no weather', () => {
  const rec = save_new();
  const text = JSON.stringify({ ...JSON.parse(codec_write(rec)), format: 6 });
  const back = codec_read(text);
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const g = game_new();
  load_weather(back.record, g);
  assert.equal(g.weather.band_on + g.weather.bank_on + g.weather.trip, 0);
  assert.equal(g.weather.anchor, -1);
});

test('a double that is not a finite number is refused', () => {
  const rec = save_new();
  const doc = JSON.parse(codec_write(rec));
  doc.wx_d = ['x'];
  assert.notEqual(codec_read(JSON.stringify(doc)).err, SAVE_OK);
});
