// The empty haunt card: opening takes what the rule left in the game and empties it, Follow makes the haunt she went to the trail's tile,
// back leaves without it, and a print that does not point has no Follow.
// Run: node --test src/ui/haunt-card.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACT_CONFIRM, ACT_BACK, ACT_UP } from '../data/codes.mjs';
import { PRINT_SAY_WENT, PRINT_SAY_LEFT } from '../data/prints.mjs';
import { HINT_SHORE } from '../data/diet.mjs';
import { game_new } from '../state/game.mjs';
import { haunt_put, haunt_to_put } from '../state/haunt.mjs';
import { haunt_card_open, haunt_card_key, haunt_card_is_open } from './haunt-card.mjs';

const WENT = 1 | (HINT_SHORE << PRINT_SAY_WENT) | (1 << PRINT_SAY_LEFT);

function game_read(say, points) {
  const game = game_new();
  haunt_put(game.haunt, 3, say, HINT_SHORE);
  if (points) haunt_to_put(game.haunt, 9, 5);
  haunt_card_open(game);
  return game;
}

test('opening takes the words from the read', () => {
  const game = game_read(WENT, true);
  assert.equal(haunt_card_is_open(), 1);
  assert.equal(game.haunt.who, 3);
  haunt_card_key(game, ACT_BACK);
  assert.equal(haunt_card_is_open(), 0);
  assert.equal(game.haunt.who, -1, 'shutting empties the read');
});

test('Follow makes the haunt she went to the trail, and shuts the card', () => {
  const game = game_read(WENT, true);
  haunt_card_key(game, ACT_CONFIRM);
  assert.deepEqual([game.haunt.follow_x, game.haunt.follow_y], [9, 5]);
  assert.equal(haunt_card_is_open(), 0);
});

test('back leaves with no trail', () => {
  const game = game_read(WENT, true);
  haunt_card_key(game, ACT_BACK);
  assert.equal(game.haunt.follow_x, -1);
});

test('a print that does not point has no Follow: ✓ shuts the card with no trail, an arrow leaves it up, back leaves', () => {
  const game = game_read(1, false);
  haunt_card_key(game, ACT_UP);
  assert.equal(haunt_card_is_open(), 1);
  haunt_card_key(game, ACT_CONFIRM);
  assert.equal(game.haunt.follow_x, -1);
  assert.equal(haunt_card_is_open(), 0);
  const again = game_read(1, false);
  haunt_card_key(again, ACT_BACK);
  assert.equal(haunt_card_is_open(), 0);
});
