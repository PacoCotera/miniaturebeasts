// A lull in the rain of a place: the place says so once, only where it was raining at his last action in it (the reference's
// patchTick :3363-3364, live.rainOn). Run: node --test src/rules/rain-lull.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_here } from '../state/game.mjs';
import { weather_band_set, weather_band_gone } from '../state/weather.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { MSG_RAIN_LULL } from '../data/codes.mjs';
import { MSG_TEXT } from '../ui/line-table.mjs';
import { rain_lull_act } from './rain-lull.mjs';

const COL = 8;
const X_OVER = 6.5;   // the band's west edge: its core is over his column
const RAINING = 10;   // the band's clock: the rain
const LULL = 95;      // the band's clock: the quiet spell (the last thirty of 120)

function game_at(x, t) {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + COL, 0);
  weather_band_set(g.weather, x, 1, t);
  return g;
}

function says_lull(g) {
  for (let i = 0; i < g.note_n; i++) if (g.note_kind[i] === MSG_RAIN_LULL) return true;
  return false;
}

test('the lull comes where it was raining at his last action: said once, then the place is dry', () => {
  const g = game_at(X_OVER, RAINING);
  rain_lull_act(g);
  assert.equal(game_here(g).rain_on, 1);
  assert.equal(says_lull(g), false);
  weather_band_set(g.weather, X_OVER, 1, LULL);
  rain_lull_act(g);
  assert.equal(says_lull(g), true);
  assert.equal(game_here(g).rain_on, 0);
  assert.equal(g.note_pri[0], 0);
  g.note_n = 0;
  rain_lull_act(g);
  assert.equal(says_lull(g), false, 'it was not raining at the last action');
});

test('a place he has not acted in, or acted in away from the rain, says nothing in a lull', () => {
  const g = game_at(X_OVER, LULL);
  rain_lull_act(g);
  assert.equal(says_lull(g), false);
  const far = game_at(-4, RAINING);
  rain_lull_act(far);
  assert.equal(game_here(far).rain_on, 0);
  weather_band_set(far.weather, X_OVER, 1, LULL);
  rain_lull_act(far);
  assert.equal(says_lull(far), false);
});

test('the storm gone is dry, not a lull; the words are the reference\'s', () => {
  const g = game_at(X_OVER, RAINING);
  rain_lull_act(g);
  weather_band_gone(g.weather);
  rain_lull_act(g);
  assert.equal(says_lull(g), false);
  assert.equal(game_here(g).rain_on, 0);
  assert.equal(MSG_TEXT[MSG_RAIN_LULL], 'The rain eases for a moment');
});
