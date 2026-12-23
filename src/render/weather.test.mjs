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
import { LEVEL_NIGHT, LEVEL_DUSK } from '../data/day.mjs';
import { wl_new, wl_set, wl_sees, wl_sprite_table, rain_draw, puffs_draw, strike_bolts_draw } from './weather.mjs';
import { fx_new, fx_pstrike, fx_expire } from './fx.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';
import { COLOUR_YELLOW, COLOUR_WHITE } from '../data/weather.mjs';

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
  wl_set(wl, g, 0, art);
  assert.equal(wl.overcast, 1);
  assert.equal(wl.band, 0);
  assert.equal(wl_sprite_table(wl, 12, 12, 0, null), tables.storm);
  wl_set(wl, g, LEVEL_NIGHT, art);
  assert.equal(wl.overcast, 0);
  assert.equal(wl_sprite_table(wl, 12, 12, 0, null), null);
});

test('the band two columns away darkens the side it comes from, wider as it nears', () => {
  const g = game();
  weather_band_set(g.weather, COL - 3 - 2, 1, 0);   // its east edge is two columns west of the place: a gap of 2
  const wl = wl_new(tables);
  wl_set(wl, g, 0, art);
  assert.equal(wl.band, 1);
  assert.equal(wl.dark_left, 1);
  const far = wl.dark_w;
  weather_band_set(g.weather, COL - 3 - 0.5, 1, 0);
  wl_set(wl, g, 0, art);
  assert.ok(wl.dark_w > far);
  assert.equal(wl_sprite_table(wl, 0, 5, 0, null), tables.storm);   // the far left, deep in the band
});

test('no band, no bank: nothing changes', () => {
  const wl = wl_new(tables);
  wl_set(wl, game(), 0, art);
  assert.equal(wl.overcast + wl.band + wl.fog_on + wl.rain + wl.puffs, 0);
  assert.equal(wl.d2, 0);
  assert.equal(wl_sees(wl, 0, 0), 1);
});

test('in the bank he sees 4 tiles; beyond them a tile takes the fog table', () => {
  const g = game();
  weather_bank_set(g.weather, { x: COL + 0.5, y: 8.5, dx: 0, dy: 0, at: 0 });
  const wl = wl_new(tables);
  wl_set(wl, g, 0, art);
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

test('the bank takes its own table and puff number at dusk and at night, the day table otherwise', () => {
  const g = game();
  weather_bank_set(g.weather, { x: COL + 0.5, y: 8.5, dx: 0, dy: 0, at: 0 });
  const wl = wl_new(tables);
  const px = g.x + APRON;
  const py = g.y + APRON;
  const cases = [[0, tables.fog, 7, 0], [LEVEL_DUSK, art.fog_dusk, 207, 1], [LEVEL_NIGHT, art.fog_night, 148, 2]];
  for (const [level, fog, tone, step] of cases) {
    wl_set(wl, g, level, art);
    assert.equal(wl.fog, fog);
    assert.equal(wl_sprite_table(wl, px + 9, py, 0, null), fog);
    assert.equal(art.puff_tones[step], tone);
  }
  assert.notEqual(art.fog_night[1], tables.fog[1]);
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
  wl_set(wl, g, 0, art);
  view.fill(0);
  const cx = (g.x + APRON) * TILE + 24;
  const cy = (g.y + APRON) * TILE + 24;
  puffs_draw(view, art, wl, { x: 9999, y: 9999 }, { now: 0, motion: 0 });   // he is far away: every puff that lies on the view is drawn
  const far = view.filter((v) => v === art.puff_tones[0]).length;
  assert.ok(far > 0);
  view.fill(0);
  puffs_draw(view, art, wl, { x: 225, y: 266 }, { now: 0, motion: 0 });   // he stands in the middle: the puffs within 5.5 tiles of him are left out
  assert.ok(view.filter((v) => v === art.puff_tones[0]).length < far);
  assert.ok(cx > 0 && cy > 0);
});

// ---------- the strike's bolt and ring in a place (the reference's :5819-5822) ----------
const BOLT = { tx: 4, ty: 6 };
const MIDDLE = { x: (BOLT.tx + APRON) * TILE + (TILE >> 1), y: (BOLT.ty + APRON) * TILE + (TILE >> 1) };

function struck_view(age, motion) {
  const fx = fx_new();
  fx_pstrike(fx, BOLT.tx, BOLT.ty, 1000);
  const view = new Uint8Array(VIEW_W * VIEW_H);
  strike_bolts_draw(view, fx, { x: 0, y: 0 }, { now: 1000 + age, motion });
  return view;
}

const at = (view, x, y) => view[y * VIEW_W + x];

test('the bolt starts 10 px right of the tile middle at the view top: 3 px of cream with a white core one right', () => {
  const view = struck_view(0, 1);
  assert.equal(at(view, MIDDLE.x + 10, 0), COLOUR_CREAM);
  assert.equal(at(view, MIDDLE.x + 11, 0), COLOUR_WHITE);
  assert.equal(at(view, MIDDLE.x + 12, 0), COLOUR_CREAM);
});

test('the bolt shows for 220 ms with motion and the whole 380 ms with less; the ring grows a pixel every 30 ms', () => {
  assert.equal(at(struck_view(219, 1), MIDDLE.x + 10, 0), COLOUR_CREAM);
  assert.equal(at(struck_view(220, 1), MIDDLE.x + 10, 0), 0);
  assert.equal(at(struck_view(379, 0), MIDDLE.x + 10, 0), COLOUR_CREAM);
  assert.equal(at(struck_view(0, 1), MIDDLE.x + 10, MIDDLE.y), COLOUR_YELLOW);
  assert.equal(at(struck_view(300, 1), MIDDLE.x + 20, MIDDLE.y), COLOUR_YELLOW);
  assert.equal(at(struck_view(300, 1), MIDDLE.x + 10, MIDDLE.y), 0);
});

test('with less motion the ring stands at 18', () => {
  assert.equal(at(struck_view(0, 0), MIDDLE.x + 18, MIDDLE.y), COLOUR_YELLOW);
  assert.equal(at(struck_view(300, 0), MIDDLE.x + 18, MIDDLE.y), COLOUR_YELLOW);
});

test('a strike is put away after 380 ms and the room holds two', () => {
  const fx = fx_new();
  for (let i = 0; i < 3; i++) fx_pstrike(fx, i, i, 100);
  assert.equal(fx.pstrike_n, 2);
  fx_expire(fx, 479);
  assert.equal(fx.pstrike_n, 2);
  fx_expire(fx, 480);
  assert.equal(fx.pstrike_n, 0);
});

test('the world draws the bolt before the weather that falls over it', () => {
  const src = readFileSync(new URL('./world.mjs', import.meta.url), 'utf8');
  assert.ok(src.indexOf('strike_over(port, sc);') > src.indexOf('over_draw(port'));
  assert.ok(src.indexOf('strike_over(port, sc);') < src.indexOf('weather_over(port, sc);'));
  const own = readFileSync(new URL('./weather.mjs', import.meta.url), 'utf8');
  assert.ok(own.indexOf('strike_outlines_draw(port.pixels') < own.indexOf('strike_bolts_draw(port.pixels'));
});

test('the storm has its own table at dusk, and by day the tufts stay green; the veil under it turns with the light', () => {
  const g = game();
  const wl = wl_new(tables);
  wl_set(wl, g, 0, art);
  assert.equal(wl.storm, tables.storm);
  assert.equal(wl.storm[133], 193);
  assert.equal(wl.veil_storm[122], 151);
  wl_set(wl, g, LEVEL_DUSK, art);
  assert.equal(wl.storm, art.storm_dusk);
  assert.equal(wl.veil_storm[122], 148);
  wl_set(wl, g, 0, art);
  assert.equal(wl.veil_storm[122], 151);
});
