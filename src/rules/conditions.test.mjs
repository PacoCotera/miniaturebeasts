// Unit test of the bottom line's conditions. Run: node --test src/rules/conditions.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from '../state/game.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { WIND_NONE } from '../data/wind.mjs';
import { wind_at } from './wind.mjs';
import { conditions_new, conditions_fill } from './conditions.mjs';

test('no weather: no bolts, no fog, the wind of the place only in a place', () => {
  const g = game_new();
  const c = conditions_new();
  g.phase = PHASE_PLACE;
  g.cell = 29;
  conditions_fill(c, g, 1, 2);
  assert.deepEqual([c.lvl, c.fog, c.wind], [0, 0, wind_at(1, 29, 2)]);
  g.phase = PHASE_MAP;
  conditions_fill(c, g, 1, 2);
  assert.equal(c.wind, WIND_NONE);
});

test('a band over his column: three bolts at the peak, the way it moves; a bank near: the fog and its drift', () => {
  const g = game_new();
  const c = conditions_new();
  g.phase = PHASE_PLACE;
  g.cell = 29;   // column 13
  weather_band_set(g.weather, 12, 1, 0);   // columns 12 to 14, centre 13.5: the peak at column 13
  conditions_fill(c, g, 1, 0);
  assert.deepEqual([c.lvl, c.dir], [3, 1]);
  weather_bank_set(g.weather, { x: 13.5, y: 1.5, dx: 0.08, dy: 0, at: 0 });
  conditions_fill(c, g, 1, 0);
  assert.deepEqual([c.fog, c.fdir], [1, 1]);
  weather_bank_set(g.weather, { x: 13.5, y: 1.5, dx: -0.08, dy: 0, at: 0 });
  conditions_fill(c, g, 1, 0);
  assert.equal(c.fdir, -1);
});
