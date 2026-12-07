// Unit tests of state/target-cue.mjs: the side the way leaves his place by, the same wherever he stands in the place, the next side after a
// crossing, and none with no target, no way known or his own place the target.
// Run: node --test src/state/target-cue.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { target_cue_side, CUE_NONE } from './target-cue.mjs';
import { world_hold } from './map-world-fixture.test.mjs';
import { game_new, game_set_entered, game_set_cell, game_set_target } from './game.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { DIR_RIGHT, DIR_DOWN } from '../data/walk.mjs';

const cell_of = (col, row) => row * MAP_W + col;

// He has been in the places `cells`, stands in the first, and the target is `target` (held, not entered).
function game_with(cells, target) {
  const game = game_new();
  for (const cell of cells) game_set_entered(game, cell);
  world_hold(game, cells.concat([target]));
  game_set_cell(game, cells[0], -1);
  game_set_target(game, target);
  return game;
}

test('the cue is the side the first crossing of the way leaves by, and the next one after he crosses', () => {
  const game = game_with([cell_of(3, 3), cell_of(4, 3), cell_of(4, 4)], cell_of(4, 5));
  assert.equal(target_cue_side(game), DIR_RIGHT);
  game_set_cell(game, cell_of(4, 3), -1);
  assert.equal(target_cue_side(game), DIR_DOWN);
  assert.equal(target_cue_side(game), DIR_DOWN, 'asking again does not move it');
});

test('there is no cue with no target, with no way known, or in the target itself', () => {
  const game = game_with([cell_of(3, 3), cell_of(4, 3)], cell_of(8, 8));
  assert.equal(target_cue_side(game), CUE_NONE, 'no way known to a place beyond the seen ones');
  game_set_target(game, -1);
  assert.equal(target_cue_side(game), CUE_NONE);
  game_set_target(game, cell_of(3, 3));
  assert.equal(target_cue_side(game), CUE_NONE);
});
