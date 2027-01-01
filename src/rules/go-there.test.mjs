// Unit tests of rules/go-there.mjs, on a made-up realm of one row of open places: Go there is offered only on the reach view over places
// he has been in; it crosses the way by the reach view's own press (10 light a crossing) and arriving clears the target; it stops where a
// crossing leaves something to read (night falling), in the place he reached, with the target kept.
// Run: node --test src/rules/go-there.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { go_there } from './go-there.mjs';
import { map_go_there_crossings as go_there_crossings } from '../state/map-way.mjs';
import { game_set_target } from '../state/game.mjs';
import { walked_row, FIRST } from '../state/map-world-fixture.test.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { COST_MAP_STEP, DAY_LIGHT, PART_LEN, PART_NIGHT } from '../data/day.mjs';

test('it is offered on the reach view with the target joined to his place by places he has been in, and counts the crossings', () => {
  const { game } = walked_row();
  game_set_target(game, FIRST);
  assert.equal(go_there_crossings(game), 3);
  game.been[FIRST + 1] = 0;
  assert.equal(go_there_crossings(game), 0, 'a place on the way he has not been in');
  game.been[FIRST + 1] = 1;
  game.phase = PHASE_PLACE;
  assert.equal(go_there_crossings(game), 0, 'in a place the reach view\'s step is not his');
  game.phase = 1;
  game_set_target(game, -1);
  assert.equal(go_there_crossings(game), 0, 'no target');
});

test('it crosses the way at 10 light a crossing and arriving clears the target', () => {
  const { game, world } = walked_row();
  game_set_target(game, FIRST);
  game.spent = 100;
  go_there(game, world);
  assert.equal(game.cell, FIRST);
  assert.equal(game.spent - 100, 3 * COST_MAP_STEP);
  assert.equal(game.target, -1);
});

test('it stops where night falls, in the place he reached, with the target kept', () => {
  const { game, world } = walked_row();
  game_set_target(game, FIRST);
  game.spent = DAY_LIGHT - PART_LEN[PART_NIGHT] - COST_MAP_STEP - 1;   // the second crossing falls into night
  go_there(game, world);
  assert.equal(game.cell, FIRST + 1, 'the crossing that fell into night is his last');
  assert.equal(game.target, FIRST);
});
