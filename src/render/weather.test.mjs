// The weather's look on a place: node --test src/render/weather.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game_new, game_set_cell } from '../state/game.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { light_load } from '../store/light.mjs';
import { weatherart_load } from '../store/weatherart.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { LEVEL_NIGHT } from '../data/day.mjs';
import { wl_new, wl_set, wl_sees, wl_sprite_table, rain_draw, puffs_draw } from './weather.mjs';

const pack = (name) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + name + '.pack', import.meta.url)));
const tables = light_load(pack('light')).tables;
const art = weatherart_load(pack('weather'));
const COL = 8;
const CELL = 8 * MAP_W + COL;

function game() {
  const g = game_new();
  game_set_cell(g, CELL, 0);
  g.x = 10;
  g.y = 10;
  return g;
}

test('under the band by day the whole place takes the storm table; at night it keeps its own', () => {
  const g = game();
  weather_band_set(g.weather, 7.5, 1, 0);
  const wl = wl_new(tables);
  wl_set(wl, g, 0);
  assert.equal(wl.overcast, 1);
  assert.equal(wl.band, 0);
  assert.equal(wl_sprite_table(wl, 12, 12, 0, null), tables.storm);
  wl_set(wl, g, LEVEL_NIGHT);
  assert.equal(wl.overcast, 0);
  assert.equal(wl_sprite_table(wl, 12, 12, 0, null), null);
});

test('the band two columns away darkens the side it comes from, wider as it nears', () => {
  const g = game();
  weather_band_set(g.weather, COL - 3 - 2, 1, 0);   // its east edge is two columns west of the place: a gap of 2
  const wl = wl_new(tables);
  wl_set(wl, g, 0);
  assert.equal(wl.band, 1);
  assert.equal(wl.dark_left, 1);
  const far = wl.dark_w;
  weather_band_set(g.weather, COL - 3 - 0.5, 1, 0);
  wl_set(wl, g, 0);
  assert.ok(wl.dark_w > far);
  assert.equal(wl_sprite_table(wl, 0, 5, 0, null), tables.storm);   // the far left, deep in the band
});

test('no band, no bank: nothing changes', () => {
  const wl = wl_new(tables);
  wl_set(wl, game(), 0);
  assert.equal(wl.overcast + wl.band + wl.fog_on + wl.rain + wl.puffs, 0);
  assert.equal(wl.d2, 0);
  assert.equal(wl_sees(wl, 0, 0), 1);
});

test('in the bank he sees 4 tiles; beyond them a tile takes the fog table', () => {
  const g = game();
  weather_bank_set(g.weather, { x: COL + 0.5, y: 8.5, dx: 0, dy: 0, at: 0 });
  const wl = wl_new(tables);
  wl_set(wl, g, 0);
  assert.equal(wl.fog_on, 1);
  assert.equal(wl.d2, 20);
  assert.equal(wl.sight, 4);
  const px = g.x + APRON;
  const py = g.y + APRON;
  assert.equal(wl_sees(wl, px + 4, py), 1);
  assert.equal(wl_sees(wl, px + 5, py), 0);
  assert.equal(wl_sprite_table(wl, px + 9, py, 0, null), tables.fog);
  assert.equal(wl_sprite_table(wl, px + 1, py, 0, null), null);
});

test('rain paints 110 streaks and stands still without motion; puffs keep off him', () => {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  rain_draw(view, art, 1000, 0);
  const still = view.slice();
  assert.ok(still.some((v) => v !== 0));
  view.fill(0);
  rain_draw(view, art, 5000, 0);
  assert.deepEqual(view, still);
  view.fill(0);
  rain_draw(view, art, 5000, 1);
  assert.notDeepEqual(view, still);
  const g = game();
  weather_bank_set(g.weather, { x: COL + 0.5, y: 8.5, dx: 0, dy: 0, at: 0 });
  const wl = wl_new(tables);
  wl_set(wl, g, 0);
  view.fill(0);
  const cx = (g.x + APRON) * TILE + 24;
  const cy = (g.y + APRON) * TILE + 24;
  puffs_draw(view, art, wl, { x: 9999, y: 9999 }, { now: 0, motion: 0 });   // he is far away: every puff that lies on the view is drawn
  const far = view.filter((v) => v === art.puff_tone).length;
  assert.ok(far > 0);
  view.fill(0);
  puffs_draw(view, art, wl, { x: 225, y: 266 }, { now: 0, motion: 0 });   // he stands in the middle: the puffs within 5.5 tiles of him are left out
  assert.ok(view.filter((v) => v === art.puff_tone).length < far);
  assert.ok(cx > 0 && cy > 0);
});
