// The cold-stones line's conditions (rules/cold.mjs); the played check of the whole line is the job's own. Run: node --test src/rules/cold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cold_due, cold_start } from './cold.mjs';
import { game_new, game_place } from '../state/game.mjs';
import { PHASE_PLACE, PHASE_START } from '../data/expedition.mjs';

const NO_STONES = { stones: { has: new Uint8Array(1000) }, realm: null };

test('the line is never due without a world, on the first expedition, outside a place, or once said for the expedition', () => {
  const game = game_new();
  game.phase = PHASE_PLACE; game.cell = 196; game.exp_n = 2;
  game_place(game, 196).last_in = 1;
  assert.equal(cold_due(game, null), 0);
  game.exp_n = 1;
  assert.equal(cold_due(game, NO_STONES), 0);
  game.exp_n = 2; game.phase = PHASE_START;
  assert.equal(cold_due(game, NO_STONES), 0);
  game.phase = PHASE_PLACE; game.cold_exp = 2;
  assert.equal(cold_due(game, NO_STONES), 0);
});

test('a place he did not enter last time, or one with no stones at all, never says it', () => {
  const game = game_new();
  game.phase = PHASE_PLACE; game.cell = 196; game.exp_n = 2;
  assert.equal(cold_due(game, NO_STONES), 0);   // last_in 0
  game_place(game, 196).last_in = 1;
  assert.equal(cold_due(game, NO_STONES), 0);   // no stones
});

test('the start map says it only after the first expedition and only on the start map', () => {
  const game = game_new();
  game.exp_n = 1; game.phase = PHASE_START;
  assert.equal(cold_start(game, NO_STONES, 196), 0);
  game.exp_n = 2; game.phase = PHASE_PLACE;
  assert.equal(cold_start(game, NO_STONES, 196), 0);
});

test('a start with stones that he did not enter last time says nothing; one he entered, or one with no stones, says it', () => {
  const game = game_new();
  game.exp_n = 2; game.phase = PHASE_START;
  const realm = { pass: new Uint8Array(1000), water: new Uint8Array(1000) };   // no cell passes: no charge
  const world = { stones: { has: new Uint8Array(1000) }, realm };
  world.stones.has[196] = 1;
  assert.equal(cold_start(game, world, 196), 0);   // stones, last_in 0: a warm one may come
  game_place(game, 196).last_in = 1;
  assert.equal(cold_start(game, world, 196), 1);   // entered last time: none can come
  assert.equal(cold_start(game, world, 197), 1);   // no stones at all
});
