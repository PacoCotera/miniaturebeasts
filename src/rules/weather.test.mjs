// Unit test of the weather's rules. Run: node --test src/rules/weather.test.mjs
// The recorded draws are the reference's own makeRng (prototypes/core/base/random.mjs) on the same seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_events_clear } from '../state/game.mjs';
import { EV_STORM_FLASH } from '../data/codes.mjs';
import { weather_set_out, weather_act, weather_band_lay, weather_start_gap, weather_band_preview, weather_flash_cell } from './weather.mjs';
import { weather_band_covers } from '../state/weather.mjs';
import { GAP_IN, GAP_BEHIND, GAP_NONE, BANK_SHARE } from '../data/weather.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_below, dice_stream_share, dice_draw_isi } from './dice.mjs';
import { day_spend } from './day.mjs';
import { weather_covers } from '../state/weather.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';

test('the stream gives the reference makeRng draws, whole numbers', () => {
  const a = dice_stream_new(12345);
  assert.equal(dice_stream_share(a), 0.9797282677609473);
  assert.equal(dice_stream_below(a, 11), 3);
  assert.equal(dice_stream_below(a, 13), 6);
  assert.equal(dice_stream_share(a), 0.817934412509203);
  assert.equal(dice_stream_share(a), 0.5094283693470061);
  assert.equal(dice_stream_below(a, 16), 5);
  const b = dice_stream_new(1811249909);   // hash(7, 'exp', 1)
  assert.equal(dice_stream_share(b), 0.44251673109829426);
  assert.equal(dice_stream_below(b, 11), 0);
  assert.equal(dice_stream_below(b, 13), 9);
  assert.ok(dice_stream_next(b) >= 0);
});

test('set-out: the band three columns upwind of the anchor, the first expedition two columns further', () => {
  const g = game_new();
  g.exp_n = 2;
  weather_band_lay(g, 5 * 16 + 10);        // column 10, east half: from the west moving east
  assert.equal(g.weather.values[0], 4);
  assert.equal(g.weather.band_dir, 1);
  weather_band_lay(g, 5 * 16 + 3);         // column 3: from the east moving west
  assert.equal(g.weather.values[0], 7);
  assert.equal(g.weather.band_dir, -1);
  g.exp_n = 1;
  weather_band_lay(g, 5 * 16 + 10);
  assert.equal(g.weather.values[0], 2);
  weather_band_lay(g, 5 * 16 + 3);
  assert.equal(g.weather.values[0], 9);
  assert.equal(g.weather.had, 1);
});

test('set-out: the bank comes from the expedition stream in the reference order, and the anchor wins over the first start', () => {
  const g = game_new();
  g.weather.anchor = 3 * 16 + 2;
  weather_set_out(g, 1, 99);
  assert.equal(g.weather.band_dir, -1);    // the anchor's column 2
  assert.equal(g.weather.bank_on, 1);      // seed 1, expedition 1: the first draw is under BANK_SHARE
  const st = dice_stream_new(dice_draw_isi(1, 'exp', 1));   // the same stream, read in the reference's order
  assert.ok(dice_stream_share(st) < BANK_SHARE);
  assert.equal(g.weather.values[1], 2.5 + dice_stream_below(st, 11));
  assert.equal(g.weather.values[2], 3.5 + dice_stream_below(st, 13));
  assert.equal(g.weather.values[3], (dice_stream_share(st) - 0.5) * 0.16);
  assert.equal(g.weather.values[4], (dice_stream_share(st) - 0.5) * 0.16);
  assert.equal(g.weather.bank_at, 14 + dice_stream_below(st, 16));
  const none = game_new();                 // seed 7, expedition 1: the first draw 0.4425 is over BANK_SHARE: no bank
  weather_set_out(none, 7, 99);
  assert.equal(none.weather.bank_on, 0);
});

test('one action: a crawl while the band covers the Probe, the trip flag, the clock', () => {
  const g = game_new();
  game_set_cell(g, 5 * 16 + 5, 0);
  weather_band_set(g.weather, 4, 1, 0);
  g.acts = 1;
  weather_act(g, 7, 10);
  assert.equal(g.weather.values[0], 4.24);
  assert.equal(g.weather.band_t, 10);
  assert.equal(g.weather.trip, 1);
  game_set_cell(g, 5 * 16 + 14, 0);
  const g2 = game_new();
  game_set_cell(g2, 5 * 16 + 14, 0);
  weather_band_set(g2.weather, 4, 1, 0);
  g2.acts = 1;
  weather_act(g2, 7, 10);
  assert.equal(g2.weather.values[0], 4.3);
  assert.equal(g2.weather.trip, 0);
});

test('the band moves by light: a step in a place a tenth of a crossing, and a beat comes once in eight light', () => {
  const g = game_new();
  game_set_cell(g, 5 * 16 + 14, 0);
  weather_band_set(g.weather, 4, 1, 0);
  let beats = 0;
  for (let step = 0; step < 80; step++) {
    g.acts += 1;
    weather_act(g, 7, 1);
    beats += g.weather.beat;
  }
  assert.equal(beats, 10);
  assert.ok(Math.abs(g.weather.values[0] - 6.4) < 1e-9);
  assert.equal(g.weather.band_t, 80);
});

test('each beat of the band tells the map the cell it flashes on, the one weather_flash_cell draws', () => {
  const g = game_new();
  game_set_cell(g, 5 * 16 + 14, 0);
  weather_band_set(g.weather, 4, 1, 0);
  let told = 0;
  for (let step = 0; step < 80; step++) {
    g.acts += 1;
    game_events_clear(g);
    weather_act(g, 7, 1);
    if (g.ev_count === 0) continue;
    assert.equal(g.ev_kind[0], EV_STORM_FLASH);
    assert.equal(g.ev_a[0], weather_flash_cell(g.weather, 7, g.exp_n, g.acts));
    told += 1;
  }
  assert.ok(told > 0);
});

test('a storm comes on about one expedition in six, the first always', () => {
  let storms = 0;
  for (let exp_n = 1; exp_n <= 40; exp_n++) {
    const g = game_new();
    g.exp_n = exp_n;
    weather_set_out(g, 5, 5 * 16 + 5);
    storms += g.weather.band_on;
    if (exp_n === 1) assert.equal(g.weather.band_on, 1);
  }
  assert.ok(storms >= 3 && storms <= 12, 'storms in 40 expeditions: ' + storms);
  const quiet = game_new();
  quiet.exp_n = 2;
  weather_set_out(quiet, 2, 5 * 16 + 5);       // seed 2, expedition 2: the draw is for no storm
  assert.equal(quiet.weather.band_on, 0);
  assert.equal(weather_start_gap(quiet, 2, 12 * 16 + 4, 12 * 16 + 4), GAP_NONE);
  const band = { on: 1, west: 0, dir: 0, heading: 9 };
  weather_band_preview(quiet, 2, 12 * 16 + 4, band);
  assert.equal(band.on, 0);
});

test('the band is gone past the map', () => {
  const g = game_new();
  weather_band_set(g.weather, 17, 1, 0);
  g.acts = 1;
  weather_act(g, 7, 1);
  assert.equal(g.weather.band_on, 0);
  weather_band_set(g.weather, -4.2, -1, 0);
  weather_act(g, 7, 1);
  assert.equal(g.weather.band_on, 0);
});

test('the bank drifts only once started, kept inside the map', () => {
  const g = game_new();
  weather_bank_set(g.weather, { x: 14.9, y: 1.05, dx: 0.5, dy: -0.5, at: 10 });
  g.acts = 9;
  weather_act(g, 7, 1);
  assert.equal(g.weather.values[1], 14.9);
  g.acts = 10;
  weather_act(g, 7, 1);
  assert.equal(g.weather.values[1], 15);
  assert.equal(g.weather.values[2], 1);
});

test('day_spend counts the action once and moves the weather', () => {
  const g = game_new();
  game_set_cell(g, 5 * 16 + 5, 0);
  weather_band_set(g.weather, 3, 1, 0);
  day_spend(g, null, 1);
  day_spend(g, null, 1);
  assert.equal(g.acts, 2);
  assert.equal(g.weather.band_t, 2);
  assert.equal(weather_covers(g.weather, 5), true);
});

test('the start map says how far the storm is from the cell: the reference stormGap, first place 196 on the first expedition', () => {
  const g = game_new();
  g.exp_n = 1;
  const first = 12 * 16 + 4;               // the reference's first place on seed 1: column 4, so the band comes from the east, west edge at 10
  assert.equal(weather_start_gap(g, 14, first, first), 167);    // 10 - 5 = 5 columns to go at 0.03 a light
  assert.equal(weather_start_gap(g, 14, first, first + 1), 134);
  assert.equal(weather_start_gap(g, 14, first, 12 * 16 + 10), GAP_IN);
  assert.equal(weather_start_gap(g, 14, first, 12 * 16 + 13), GAP_BEHIND);
  g.exp_n = 2;                             // from the second expedition the band stands two columns nearer
  assert.equal(weather_start_gap(g, 14, first, first), 100);
  g.weather.anchor = 5 * 16 + 10;          // an anchor wins over the first place: column 10, the band comes from the west over columns 4 to 6
  assert.equal(weather_start_gap(g, 14, first, 5 * 16 + 5), GAP_IN);
  assert.equal(weather_start_gap(g, 14, first, 5 * 16 + 3), GAP_BEHIND);
  assert.equal(weather_start_gap(g, 14, first, 5 * 16 + 10), 100);
});

test('the start map\'s picture lies where its words say: the preview band covers the GAP_IN columns, on any expedition', () => {
  const g = game_new();
  const first = 12 * 16 + 4;
  const band = { on: 0, west: 0, dir: 0, heading: 9 };
  for (const exp_n of [1, 2, 3]) {
    g.exp_n = exp_n;
    weather_band_preview(g, 14, first, band);
    assert.equal(band.on, 1);
    assert.equal(band.heading, 0);
    for (let col = 0; col < 16; col++) {
      const under = weather_start_gap(g, 14, first, 12 * 16 + col) === GAP_IN;
      assert.equal(weather_band_covers(band.on, band.west, col), under, 'expedition ' + exp_n + ' column ' + col);
    }
  }
  g.exp_n = 2;
  g.weather.anchor = 5 * 16 + 10;
  weather_band_preview(g, 14, first, band);
  weather_band_lay(g, g.weather.anchor);   // what set-out lays from the same anchor
  assert.equal(band.west, g.weather.values[0]);
  assert.equal(band.dir, g.weather.band_dir);
});
