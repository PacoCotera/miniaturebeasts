// Unit test of the weather record and its reads. Run: node --test src/state/weather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import {
  weather_new, weather_clear, weather_band_set, weather_band_move, weather_band_gone, weather_bank_set, weather_mark, weather_marks_clear, weather_trip_set, weather_set_anchor,
} from './weather.mjs';
import { weather_keep, weather_trail_add, weather_trail_spent } from './weather.mjs';
import { TRAIL_THIS, TRAIL_KEPT } from '../data/weather.mjs';
import { weather_band_read, weather_band_covers, weather_off, weather_rain_ends_in } from './weather.mjs';
import { weather_covers, weather_lull, weather_rain, weather_peak, weather_level, weather_in_bank, weather_bank_near, weather_bank_active } from './weather.mjs';

test('the game record holds a weather record with no band and no bank', () => {
  const g = game_new();
  assert.equal(g.weather.band_on, 0);
  assert.equal(g.weather.bank_on, 0);
  assert.equal(g.weather.anchor, -1);
  assert.equal(weather_level(g.weather, 5), 0);
});

test('the band covers a column by its edges, as the reference does', () => {
  const w = weather_new();
  weather_band_set(w, 4, 1, 0);
  assert.equal(weather_covers(w, 2), false);
  assert.equal(weather_covers(w, 3), false);   // 3 + 1 > 4 is not true: the band's west edge is the column's east edge
  assert.equal(weather_covers(w, 4), true);
  assert.equal(weather_covers(w, 6), true);    // 6 < 7
  assert.equal(weather_covers(w, 7), false);
  weather_band_gone(w);
  assert.equal(weather_covers(w, 5), false);
});

test('the map reads the band as { on, west, dir, heading }: its west edge as the game keeps it, gone when it is gone', () => {
  const w = weather_new();
  const band = { on: 9, west: 9, dir: 9, heading: 9 };
  weather_band_read(w, band);
  assert.deepEqual(band, { on: 0, west: 0, dir: 0, heading: 1 });
  weather_band_set(w, 2.25, -1, 3);
  weather_band_read(w, band);
  assert.deepEqual(band, { on: 1, west: 2.25, dir: -1, heading: 1 });
  weather_band_gone(w);
  weather_band_read(w, band);
  assert.equal(band.on, 0);
  assert.equal(weather_band_covers(1, 2.25, 5), true);   // the rules' test of a covered column on the record's numbers: columns 2 to 5
  assert.equal(weather_band_covers(1, 2.25, 6), false);
  assert.equal(weather_band_covers(1, 2.25, 1), false);
  assert.equal(weather_band_covers(0, 2.25, 4), false);
});

test('the band keeps the reference doubles: five crawls from 3 are 4.000000000000001', () => {
  const w = weather_new();
  weather_band_set(w, 3, 1, 0);
  for (let i = 0; i < 5; i++) weather_band_move(w, 0.2, 1);
  assert.equal(w.values[0], 4.000000000000001);
  assert.equal(w.band_t, 5);
});

test('rain, peak, lull and the level at a column', () => {
  const w = weather_new();
  weather_band_set(w, 4, 1, 0);                // centre 5.5
  assert.equal(weather_rain(w, 5), true);      // off 0
  assert.equal(weather_peak(w, 5), true);
  assert.equal(weather_level(w, 5), 3);
  assert.equal(weather_level(w, 4), 2);        // off 1: rain, not the peak
  assert.equal(weather_level(w, 6), 2);        // off 1: rain
  assert.equal(weather_level(w, 3), 1);        // not covered, the band is the edge of the gap: approaching
  assert.equal(weather_level(w, 9), 1);        // past the band moving east: the gap 9 - 7 = 2 is under four
  assert.equal(weather_level(w, 12), 0);       // past it by more than four
  w.band_t = 90;
  assert.equal(weather_lull(w), true);
  assert.equal(weather_rain(w, 5), false);
  assert.equal(weather_level(w, 5), 1);
  w.band_t = 210;
  assert.equal(weather_lull(w), true);
  w.band_t = 80;
  assert.equal(weather_lull(w), false);
});

test('the level looks four columns ahead of a band moving west', () => {
  const w = weather_new();
  weather_band_set(w, 12, -1, 0);
  assert.equal(weather_level(w, 7), 0);        // the gap is 12 - 8 = 4: not less than 4
  assert.equal(weather_level(w, 8), 1);        // gap 3
  assert.equal(weather_level(w, 6), 0);
});

test('the bank is active from its action and a cell is in it by its centre', () => {
  const w = weather_new();
  weather_bank_set(w, { x: 5.5, y: 5.5, dx: 0.01, dy: -0.01, at: 14 });
  assert.equal(weather_bank_active(w, 13), false);
  assert.equal(weather_bank_active(w, 14), true);
  assert.equal(weather_in_bank(w, 13, 5 * 16 + 5), 0);
  assert.equal(weather_in_bank(w, 14, 5 * 16 + 5), 1);
  assert.equal(weather_in_bank(w, 14, 5 * 16 + 8), 0);   // 3 columns off: over the radius 2.4
  assert.equal(weather_bank_near(w, 14, 5 * 16 + 8), 1); // a cell of the 5 x 5 round it is in the bank
  assert.equal(weather_bank_near(w, 14, 5 * 16 + 13), 0);
});

test('the rain ends in as many light as the band\'s core takes to pass the column: a crawl while it covers it, else its speed', () => {
  const w = weather_new();
  weather_band_set(w, 8.4, 1, 0);   // the column 8's centre is 1.4 from the core: the rain ends at 1.5, five crawls of 0.024 on
  assert.equal(weather_rain_ends_in(w, 8, 5), 5);
  assert.equal(weather_rain_ends_in(w, 8, 4), 0, 'not within four');
  weather_band_set(w, 7.4, 1, 0);   // 46 crawls to 8.504
  assert.equal(weather_rain_ends_in(w, 8, 46), 46);
  assert.equal(weather_rain_ends_in(w, 8, 45), 0, 'not within 45');
  weather_band_set(w, 9.6, -1, 0);   // its core is 2.6 from the column's centre: not over it now
  assert.equal(weather_rain_ends_in(w, 8, 4), 0);
  weather_band_set(w, 7.7, -1, 0);   // going west, its core 0.7 from the centre: it passes within 100 light
  assert.ok(weather_rain_ends_in(w, 8, 100) > 0);
  assert.equal(weather_rain_ends_in(weather_new(), 8, 4), 0, 'no band');
});

test('how far the column is from the core: 99 with no band', () => {
  const w = weather_new();
  assert.equal(weather_off(w, 8), 99);
  weather_band_set(w, 7, 1, 0);
  assert.equal(weather_off(w, 8), 0);
  assert.equal(weather_off(w, 10), 2);
});

test('clear forgets the expedition but keeps the anchor and the marks (the turn spends them); the flag has its writer', () => {
  const w = weather_new();
  weather_band_set(w, 4, 1, 3);
  weather_bank_set(w, { x: 5, y: 5, dx: 0, dy: 0, at: 20 });
  weather_mark(w, 17);
  weather_trip_set(w);
  weather_set_anchor(w, 99);
  assert.equal(w.marks[17], 1);
  weather_clear(w);
  assert.equal(w.band_on + w.bank_on + w.trip + w.had, 0);
  assert.equal(w.anchor, 99);
  assert.equal(w.marks[17], 1);
  weather_marks_clear(w);
  assert.equal(w.marks[17], 0);
});

test('the trail: an expedition\'s cells join the day\'s when it ends, a new one starts empty, the turn spends the day\'s', () => {
  const w = weather_new();
  weather_trail_add(w, 40);
  assert.equal(w.trail[40], TRAIL_THIS);
  weather_keep(w);
  assert.equal(w.trail[40], TRAIL_THIS | TRAIL_KEPT);
  weather_clear(w);   // the next expedition sets out
  assert.equal(w.trail[40], TRAIL_KEPT);
  weather_trail_add(w, 41);
  weather_trail_spent(w);   // a night passes in it: the day's is spent, its own stays
  assert.deepEqual([w.trail[40], w.trail[41]], [0, TRAIL_THIS]);
});
