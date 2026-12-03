// Unit tests of rules/act-turn.mjs: the place's turn is written on the game, so the press turns the place once for an act that has not
// turned it, and a new expedition starts again. Run: node --test src/rules/act-turn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { act_mark, act_turn } from './act-turn.mjs';
import { press_action } from './press.mjs';
import { day_spend } from './day.mjs';
import { game_new, game_set_pos, game_set_facing, game_turn_clear } from '../state/game.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { COST_WAIT } from '../data/day.mjs';
import { ACT_RIGHT } from '../data/codes.mjs';
import { DIR_UP } from '../data/walk.mjs';

const blocked = Uint8Array.from([0, 1]);
const STEP = { moved: 0, gait: 0, px: 0, py: 0, cell: 0, turned: 0 };

function game_in_field() {
  const g = game_new();
  game_set_pos(g, 4, 4);
  game_set_facing(g, DIR_UP);
  return [g, level_make(place_hand(9, 9), blocked)];
}

test('the turn writes the action count it turned at', () => {
  const [g, lv] = game_in_field();
  const mark = { days: 0, part: 0 };
  act_mark(g, mark);
  day_spend(g, lv, COST_WAIT);
  assert.notEqual(g.turn_acts, g.acts);
  act_turn(g, lv, null, STEP, mark);
  assert.equal(g.turn_acts, g.acts);
});

test('an act that spent light and was not turned gets its turn from the press', () => {
  const [g, lv] = game_in_field();
  press_action(g, lv, ACT_RIGHT);
  assert.equal(g.acts, 1);
  assert.equal(g.turn_acts, 1);
});

test('a new expedition starts the turn at none with the count', () => {
  const [g] = game_in_field();
  g.turn_acts = 7;
  game_turn_clear(g);
  assert.equal(g.turn_acts, 0);
});
