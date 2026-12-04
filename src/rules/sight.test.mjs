// Unit test of rules/sight.mjs: the window of the walk view, then the sight's limit. Run: node --test src/rules/sight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { game_new, game_set_pos, game_set_cell } from '../state/game.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { WINDOW_X } from '../data/night.mjs';
import { MAP_W } from '../data/expedition.mjs';

test('in the bank by day: within 4 and a half (dx squared plus dy squared at most 20), and not past it', () => {
  const g = game_new();
  game_set_pos(g, 20, 20);
  game_set_cell(g, 8 * MAP_W + 8, 0);
  assert.equal(sight_reaches(g, 20 + WINDOW_X, 20), 1, 'no bank: everything is in sight');
  weather_bank_set(g.weather, { x: 8.5, y: 8.5, dx: 0, dy: 0, at: 0 });
  assert.equal(sight_reaches(g, 24, 22), 1);   // 16 + 4 = 20
  assert.equal(sight_reaches(g, 24, 23), 0);   // 16 + 9 = 25
  assert.equal(sight_reaches(g, 25, 20), 0);   // 25
  assert.equal(sight_reaches(g, 20, 24), 1);   // 16
  assert.equal(sight_reaches(g, 20 + WINDOW_X, 20), 0);
});
