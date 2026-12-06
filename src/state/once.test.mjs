// Unit tests of state/once.mjs and of the place's two expedition flags (state/game.mjs). Run: node --test src/state/once.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { once_new, once_spend, once_clear, once_has, once_at } from './once.mjs';
import { game_new, game_set_entered, game_set_exp_in, game_exp_in_clear, game_last_in_take, game_count_call } from './game.mjs';
import { CALLS_MAX } from '../data/save-limits.mjs';
import { place_new } from './place.mjs';
import { ONCE_FRUIT, ONCE_TEACH_EATS, ONCE_N } from '../data/once.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

test('a flag is spent once, in the order spent, and asked by its code', () => {
  const o = once_new();
  assert.equal(once_has(o, ONCE_FRUIT), 0);
  assert.equal(once_spend(o, ONCE_TEACH_EATS), 1);
  assert.equal(once_spend(o, ONCE_FRUIT), 1);
  assert.equal(once_spend(o, ONCE_TEACH_EATS), 0);
  assert.equal(o.count, 2);
  assert.equal(once_at(o, 0), ONCE_TEACH_EATS);
  assert.equal(once_at(o, 1), ONCE_FRUIT);
  assert.equal(once_has(o, ONCE_FRUIT), 1);
});

test('every code there is can be spent, and clearing gives them all back', () => {
  const o = once_new();
  for (let c = 1; c <= ONCE_N; c++) assert.equal(once_spend(o, c), 1);
  assert.equal(o.count, ONCE_N);
  once_clear(o);
  assert.equal(o.count, 0);
  assert.equal(once_has(o, ONCE_FRUIT), 0);
  assert.equal(once_spend(o, ONCE_FRUIT), 1);
});

test('a place starts with neither expedition flag; entering sets the expedition\'s, and only the set-out clears it', () => {
  const p = place_new();
  assert.equal(p.exp_in, 0); assert.equal(p.last_in, 0);
  const g = game_new();
  g.place = Array.from({ length: MAP_CELLS + 1 }, place_new);
  game_set_entered(g, 7); game_set_exp_in(g, 7);
  assert.equal(g.place[7].entered, 1); assert.equal(g.place[7].exp_in, 1); assert.equal(g.place[8].exp_in, 0);
  game_exp_in_clear(g);
  assert.equal(g.place[7].exp_in, 0);
  assert.equal(g.place[7].entered, 1, 'the ever flag stays');
});

test('the Calls made in a place are counted for it and stop at the record\'s byte', () => {
  const g = game_new();
  g.place = Array.from({ length: MAP_CELLS + 1 }, place_new);
  g.slot = 4;
  for (let i = 0; i < CALLS_MAX + 20; i++) game_count_call(g);
  assert.equal(g.place[4].calls, CALLS_MAX);
  assert.equal(g.place[5].calls, 0);
  assert.equal(g.calls, CALLS_MAX + 20, 'the game\'s own count is not the place\'s');
});

test('the last expedition\'s flags are copied from this one\'s, place by place', () => {
  const g = game_new();
  g.place = Array.from({ length: MAP_CELLS + 1 }, place_new);
  game_set_exp_in(g, 3); game_set_exp_in(g, 4);
  game_last_in_take(g);
  assert.equal(g.place[3].last_in, 1); assert.equal(g.place[4].last_in, 1); assert.equal(g.place[5].last_in, 0);
  game_exp_in_clear(g);
  game_set_exp_in(g, 5);
  game_last_in_take(g);
  assert.equal(g.place[3].last_in, 0, 'a place left out of the newer walk is no longer one of the last');
  assert.equal(g.place[5].last_in, 1);
});
