// Unit tests of ui/moment-lines.mjs: the words of a meal and a settle, with the kind's name or "creature".
// Run: node --test src/ui/moment-lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { meal_eating_line, meal_ate_line, meal_away_line, settled_line } from './moment-lines.mjs';
import { WHERE_WATER, WHERE_SIDE } from '../data/where.mjs';

test('the meal: the kind\'s name when the Station knows it, else "creature"', () => {
  assert.equal(meal_eating_line({ msg_a: 2, msg_b: 1 }), 'The Untuva is eating the fruit');
  assert.equal(meal_eating_line({ msg_a: 2, msg_b: 0 }), 'The creature is eating the fruit');
  assert.equal(meal_ate_line({ msg_a: 2, msg_b: 1 }), 'The Untuva ate your fruit');
});

test('a meal off the screen: "Something ate the fruit" and where', () => {
  assert.equal(meal_away_line({ msg_a: WHERE_WATER }), 'Something ate the fruit by the water');
  assert.equal(meal_away_line({ msg_a: WHERE_SIDE + 4 }), 'Something ate the fruit to the north-east');
});

test('the settle: the Data it paid first, or the hold is full', () => {
  assert.equal(settled_line({ msg_a: 1, msg_b: 3 }), '+1 Data · the Tuikis settled');
  assert.equal(settled_line({ msg_a: 1, msg_b: 1 }), '+1 Data · the creature settled');
  assert.equal(settled_line({ msg_a: 1, msg_b: 2 }), 'The Tuikis settled · Data full (20 of 20)');
});
