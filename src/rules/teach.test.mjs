// Unit tests of the fruit teaching line: when it is due, and its words by the length of her name. Run: node --test src/rules/teach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { teach_fruit_due } from './teach.mjs';
import { game_new, game_set_pos, game_set_facing, game_here, game_set_carry } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { game_cr_token } from '../state/creature.mjs';

function setup() {
  const g = game_new();
  g.phase = PHASE_PLACE;
  g.slot = 0;
  game_set_pos(g, 10, 10);
  game_set_facing(g, DIR_RIGHT);
  game_cr_token(g, 0, 1, 12, 10, 0, 0, 0, 0, 0);
  night_met_add(g.night, 1, 1);
  return g;
}

test('due for a named Loika in sight with her kind not identified, nothing in the hand', () => {
  assert.equal(teach_fruit_due(setup(), 1), 1);
});

test('not due with no unidentified Loika in sight, fruit in the hand or a pod in the Case', () => {
  assert.equal(teach_fruit_due(setup(), -1), 0);
  const g = setup();
  game_set_carry(g, 1);
  assert.equal(teach_fruit_due(g, 1), 0);
  const p = setup();
  p.hold.pod_n = 1;
  assert.equal(teach_fruit_due(p, 1), 0);
});

test('not due once she has bolted', () => {
  const g = setup();
  game_here(g).cr_ease[0] = 3;
  assert.equal(teach_fruit_due(g, 1), 0);
});
