// Unit tests of rules/own-marks.mjs (docs/map.md): a mark is dropped on the tile he stands on, only in a place, and says whether the
// oldest went to make room.
// Run: node --test src/rules/own-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { own_marks_drop, DROP_NONE, DROP_KEPT, DROP_OLDEST } from './own-marks.mjs';
import { game_new, game_set_cell, game_set_phase, game_set_pos } from '../state/game.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { MARKS_MAX, MARK_SQUARE, MARK_CROSS } from '../data/map.mjs';

function game_in_place() {
  const game = game_new();
  game_set_cell(game, 196, 0);
  game_set_phase(game, PHASE_PLACE);
  game_set_pos(game, 5, 7);
  return game;
}

test('a mark stands on the tile he is on, in the place he is in', () => {
  const game = game_in_place();
  assert.equal(own_marks_drop(game, MARK_SQUARE), DROP_KEPT);
  const marks = game.own_marks;
  assert.deepEqual([marks.count, marks.cell[0], marks.tile_x[0], marks.tile_y[0], marks.shape[0]], [1, 196, 5, 7, MARK_SQUARE]);
});

test('away from a place there is no tile to mark, and nothing is dropped', () => {
  const game = game_in_place();
  game_set_phase(game, PHASE_MAP);
  assert.equal(own_marks_drop(game, MARK_SQUARE), DROP_NONE);
  assert.equal(game.own_marks.count, 0);
});

test('the ninth mark says the oldest went; a new shape on a marked tile replaces it and says nothing went', () => {
  const game = game_in_place();
  for (let i = 0; i < MARKS_MAX; i++) {
    game_set_pos(game, i, 3);
    assert.equal(own_marks_drop(game, MARK_SQUARE), DROP_KEPT);
  }
  game_set_pos(game, 3, 3);
  assert.equal(own_marks_drop(game, MARK_CROSS), DROP_KEPT, 'the tile held a mark: it is replaced');
  assert.equal(game.own_marks.count, MARKS_MAX);
  game_set_pos(game, 20, 20);
  assert.equal(own_marks_drop(game, MARK_CROSS), DROP_OLDEST);
  assert.equal(game.own_marks.count, MARKS_MAX);
  assert.equal(game.own_marks.tile_x[0], 1, 'the mark on (0, 3) went');
});
