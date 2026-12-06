// Unit tests of rules/turn-arrive.mjs: what the world turn draws after the storm's marks. Run: node --test src/rules/turn-arrive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_arrive } from './turn-arrive.mjs';
import { dice_stream_new, dice_stream_next } from './dice.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { weather_trail_add } from '../state/weather.mjs';
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';

function game_make(comp) {
  const game = game_new();
  game_set_world(game, { realm: { comp } });
  return game;
}

// How many draws the arrivals took from a stream that starts at 7.
function draws_of(game) {
  const st = dice_stream_new(7);
  turn_arrive(game, st);
  const mine = st[0];
  const probe = dice_stream_new(7);
  for (let count = 0; count < 5; count++) {
    if (probe[0] === mine) return count;
    dice_stream_next(probe);
  }
  return -1;
}

test('a bloom is one pick among the cells of the walkable part away from the trail', () => {
  assert.equal(draws_of(game_make(new Uint8Array(MAP_CELLS).fill(1))), 1);
});

test('a land with no walkable part draws no bloom', () => {
  assert.equal(draws_of(game_make(new Uint8Array(MAP_CELLS))), 0);
});

test('every cell within four steps of the trail is no place for a bloom: a trail that covers the walkable part leaves none', () => {
  const comp = new Uint8Array(MAP_CELLS);
  comp[0] = 1;
  comp[4] = 1;   // four steps along the top row
  const game = game_make(comp);
  weather_trail_add(game.weather, 0);
  assert.equal(draws_of(game), 0);
});

test('the cell five steps from the trail is away from it', () => {
  const comp = new Uint8Array(MAP_CELLS);
  comp[5] = 1;
  const game = game_make(comp);
  weather_trail_add(game.weather, 0);
  assert.equal(draws_of(game), 1);
  assert.ok(MAP_W > 5);
});
