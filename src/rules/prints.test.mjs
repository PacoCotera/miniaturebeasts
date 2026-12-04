// Unit tests of rules/prints.mjs on the cases a hand-made place can state: no prints where no Loika has a haunt, and none read with fruit in the hand. The reading itself (a routine that has moved on, the Log's
// row, her page's keep) is held by the replays and the real-save test. Run: node --test src/rules/prints.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { prints_check, prints_marks, PRINTS_NONE } from './prints.mjs';
import { status_new } from './status.mjs';
import { finds_action } from './finds.mjs';
import { game_new, game_set_pos, game_set_carry } from '../state/game.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { CHECK_READ_PRINTS } from '../data/codes.mjs';

const lv = level_make(place_hand(8, 8), Uint8Array.from([0, 1]));

test('a place with no Loika has no prints to read', () => {
  const g = game_new();
  game_set_pos(g, 3, 3);
  assert.equal(prints_check(g, lv), PRINTS_NONE);
  assert.notEqual(finds_action(g, lv), CHECK_READ_PRINTS);
});

test('fruit in the hand reads no prints', () => {
  const g = game_new();
  game_set_pos(g, 3, 3);
  game_set_carry(g, 1);
  assert.equal(prints_check(g, lv), PRINTS_NONE);
});

test('a place with no Loika draws no prints', () => {
  const out = status_new();
  out.paw_n = 5;
  prints_marks(out, game_new(), lv);
  assert.equal(out.paw_n, 0);
});
