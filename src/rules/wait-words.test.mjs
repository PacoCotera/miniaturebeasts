// What a wait says of the weather: the parts of each change, in the reference's order and words (index.html:3249-3259).
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell } from '../state/game.mjs';
import { weather_band_set, weather_band_move, weather_band_gone, weather_bank_set, weather_trip_set } from '../state/weather.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { wait_words_before, wait_words_diff, wait_words_pack } from './wait-words.mjs';
import { wait_lines } from '../ui/wait-lines.mjs';

const COL = 8;   // his column

function said(g) {
  return wait_lines({ msg_a: wait_words_pack(0), msg_b: wait_words_pack(1) });
}

// A band with its west edge at x, going dir; one wait moves it by `step`; returns what the wait said ('' for nothing).
function wait_band(x, dir, t, step) {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + COL, 0);
  weather_band_set(g.weather, x, dir, t);
  wait_words_before(g);
  weather_band_move(g.weather, step, 1);
  return wait_words_diff(g) === 0 ? '' : said(g);
}

test('the band far off says nothing; nearing his column it creeps, then the rain sets in', () => {
  assert.equal(wait_band(-4, 1, 0, 0.25), '');   // level 0 before and after
  assert.equal(wait_band(3.5, 1, 0, 0.25), 'The storm creeps east');   // level 1 both times (the edge under four columns away)
  assert.equal(wait_band(6.5, 1, 0, 0.25), 'The storm creeps east');   // the peak both times
  assert.equal(wait_band(10, -1, 0, -0.25), 'The storm creeps west');
});

test('a rise to 2 or more from under 2 is "the rain sets in", any other rise "the storm moves <way>"', () => {
  assert.equal(wait_band(5.5, 1, 0, 0.25), 'The rain sets in');   // covered (level 1) to rain (2)
  assert.equal(wait_band(6.2, 1, 0, 0.25), 'The storm moves east');   // rain (2) to the peak (3)
});

test('a fall to 0 is "moves off <way>", another fall "the rain eases"', () => {
  assert.equal(wait_band(12.9, -1, 0, 0.2), 'The storm moves off west');   // the leading edge four columns off: level 1 to 0
  assert.equal(wait_band(6.5, -1, 0, -0.25), 'The rain eases');   // the peak to rain
});

test('a band that has left the map: "the storm has passed" only when it was over his column this trip', () => {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + COL, 0);
  weather_band_set(g.weather, 17, 1, 5);
  weather_trip_set(g.weather);
  wait_words_before(g);
  weather_band_gone(g.weather);
  assert.equal(wait_words_diff(g), 1);
  assert.equal(said(g), 'The storm has passed');
  wait_words_before(g);   // a second wait with the weather still: no part is left over from the first
  assert.equal(wait_words_diff(g), 0);
  assert.equal(wait_words_pack(0), 0);
  assert.equal(wait_words_pack(1), 0);
  const far = game_new();   // the band crossed the map and never came over him: no storm passed him
  game_set_cell(far, 3 * MAP_W + COL, 0);
  weather_band_set(far.weather, 17, 1, 5);
  wait_words_before(far);
  weather_band_gone(far.weather);
  assert.equal(wait_words_diff(far), 0);
});

test('the fog bank rolls in and drifts off, joined to the storm\'s part by " · "', () => {
  const h = game_new();
  game_set_cell(h, 3 * MAP_W + COL, 0);
  weather_bank_set(h.weather, { x: 8.5, y: 3.5, dx: 0, dy: 0, at: 5 });
  wait_words_before(h);
  h.acts = 5;
  assert.equal(wait_words_diff(h), 1);
  assert.equal(said(h), 'The fog bank rolls in');
  wait_words_before(h);
  h.acts = 5;
  h.weather.values[1] = 3;   // the bank's centre moves away
  assert.equal(wait_words_diff(h), 1);
  assert.equal(said(h), 'The fog bank drifts off');
  const k = game_new();
  game_set_cell(k, 3 * MAP_W + COL, 0);
  weather_band_set(k.weather, 5.5, 1, 0);
  weather_bank_set(k.weather, { x: 8.5, y: 3.5, dx: 0, dy: 0, at: 5 });
  wait_words_before(k);
  k.acts = 5;
  weather_band_move(k.weather, 0.25, 1);
  assert.equal(wait_words_diff(k), 2);
  assert.equal(said(k), 'The rain sets in · the fog bank rolls in');
});
