// Unit tests of rules/turn-storm.mjs: the storm's marked cells in the turn's stream. Run: node --test src/rules/turn-storm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_storm } from './turn-storm.mjs';
import { news_new } from './turn-news.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_chance } from './dice.mjs';
import { TURN_STONE_CHARGES } from '../data/turn.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { weather_mark, weather_keep, weather_marks_clear } from '../state/weather.mjs';
import { world_new } from '../state/world.mjs';
import { stones_load } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

// A realm of passable land with a lake at cell 12, three cells with 2, 1 and 0 stones.
function game_make() {
  const realm = { land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(2 * MAP_CELLS) };
  realm.water[12] = 1;
  realm.pass[12] = 0;
  realm.pass[13] = 0;
  const w = world_new(realm);
  stones_load(w.stones, stones_bytes({ seed: 1, cells: [
    { cell: 5, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0], [1, 4, 4, 0]]] },
    { cell: 9, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0]]] },
  ] }));
  const g = game_new();
  game_set_world(g, w);
  return g;
}

// The draws the turn makes for the cells given in order: a draw for each stone and one for each cell's strike mark.
function expected(cells, stones) {
  const st = dice_stream_new(11);
  for (const c of cells) for (let i = 0; i < stones[c] + 1; i++) dice_stream_next(st);
  return st[0];
}

const STONES = { 5: 2, 9: 1, 3: 0 };

test('the kept cells come first in their order, then the rest rising: the draws made are those of that order', () => {
  const g = game_make();
  for (const c of [3, 5, 9]) weather_mark(g.weather, c);
  g.weather.kept[0] = 9;
  g.weather.kept_n = 1;
  const st = dice_stream_new(11);
  assert.equal(turn_storm(g, st, news_new()), 3);
  assert.equal(st[0], expected([9, 3, 5], STONES));
});

test('a cell that is water or cannot be stood on draws nothing and is not visited', () => {
  const g = game_make();
  weather_mark(g.weather, 12);
  weather_mark(g.weather, 13);
  const st = dice_stream_new(11);
  assert.equal(turn_storm(g, st, news_new()), 0);
  assert.equal(st[0], 11);
});

test('weather_keep keeps the marked cells once, in rising order after those already kept; a spent turn clears both', () => {
  const g = game_make();
  const w = g.weather;
  for (const c of [8, 2]) weather_mark(w, c);
  weather_keep(w);
  assert.deepEqual(Array.from(w.kept.slice(0, w.kept_n)), [2, 8]);
  weather_mark(w, 1);
  weather_mark(w, 2);
  weather_keep(w);
  assert.deepEqual(Array.from(w.kept.slice(0, w.kept_n)), [2, 8, 1]);
  weather_marks_clear(w);
  assert.equal(w.kept_n, 0);
});

test('the tally hears of the marked cells and of those where a stone drew a charge, in the order visited', () => {
  const g = game_make();
  for (const c of [3, 5, 9]) weather_mark(g.weather, c);
  const news = news_new();
  turn_storm(g, dice_stream_new(11), news);
  const replay = dice_stream_new(11);
  const hits = [];
  for (const c of [3, 5, 9]) {
    let hit = false;
    for (let stone = 0; stone < STONES[c]; stone++) hit = dice_stream_chance(replay, TURN_STONE_CHARGES) === 1 || hit;
    dice_stream_next(replay);
    if (hit) hits.push(c);
  }
  assert.equal(news.marked_n, 3);
  assert.deepEqual(Array.from(news.charged.slice(0, news.charged_n)), hits);
});
