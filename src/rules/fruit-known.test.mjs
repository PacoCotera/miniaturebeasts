// Unit tests of the fruit he has seen and not taken (rules/fruit-known.mjs) on a small made-up place.
// Run: node --test src/rules/fruit-known.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fruit_known_update } from './fruit-known.mjs';
import { game_new, game_here, game_seen_lift, game_set_bare } from '../state/game.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';

const blocked = Uint8Array.from([0, 1]);

// 3 x 3 open tiles with a bush at (0, 0) and one at (2, 2).
function level_two_bushes() {
  const p = place_hand(3, 3);
  place_hand_piece(p, 0, FEAT_BUSH, 1, 0, 0);
  place_hand_piece(p, 0, FEAT_BUSH, 2, 2, 2);
  return level_make(p, blocked);
}

test('a bearing bush on a lifted tile is fruit known, one under the veil is not', () => {
  const lv = level_two_bushes();
  const g = game_new();
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 0, 'nothing lifted yet');
  game_seen_lift(g, 0, 0);
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 1);
  game_seen_lift(g, 2, 2);
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 2);
});

test('a bush he has picked bare is not counted, and the count falls when it is', () => {
  const lv = level_two_bushes();
  const g = game_new();
  game_seen_lift(g, 0, 0);
  game_seen_lift(g, 2, 2);
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 2);
  game_set_bare(g, g.slot, 0, 1);
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 1);
});

test('fruit lying on a lifted tile counts with the bushes, fruit on a tile under the veil does not', () => {
  const lv = level_two_bushes();
  const g = game_new();
  fruit_add(game_here(g).fruit, 1, 1, 0);
  fruit_add(game_here(g).fruit, 2, 0, 0);
  game_seen_lift(g, 1, 1);
  fruit_known_update(g, lv);
  assert.equal(game_here(g).fruit_known, 1);
});

test('a place he is not in keeps the count he left it with', () => {
  const lv = level_two_bushes();
  const g = game_new();
  g.slot = 3;
  game_seen_lift(g, 0, 0);
  fruit_known_update(g, lv);
  assert.equal(g.place[3].fruit_known, 1);
  g.slot = 7;
  fruit_known_update(g, lv);
  assert.equal(g.place[7].fruit_known, 0, 'the place he now stands in is counted from its own tiles');
  assert.equal(g.place[3].fruit_known, 1, 'the place he left keeps what he left it with');
});
