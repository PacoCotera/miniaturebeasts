import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_seen_lift, game_set_out } from './game.mjs';
import { readmap_seen, readmap_flag_cell } from './read-map.mjs';

test('a place\'s seen rows are the veil\'s own bits, by realm cell', () => {
  const g = game_new();
  game_set_out(g, 7, 2);
  g.cell = 7;
  g.slot = 7;
  game_seen_lift(g, 3, 5);
  assert.equal((readmap_seen(g, 7)[5] >>> 3) & 1, 1);
  assert.equal(readmap_seen(g, 7)[5] >>> 4, 0);
  assert.equal(readmap_seen(g, 8)[5], 0);
});

test('the flag stands in the cell he set out from, and nowhere before', () => {
  const g = game_new();
  assert.equal(readmap_flag_cell(g), -1);
  game_set_out(g, 172, 2);
  assert.equal(readmap_flag_cell(g), 172);
});
