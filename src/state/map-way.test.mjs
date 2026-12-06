// Unit tests of state/map-way.mjs: the fewest crossings over the places he has seen, the target's own place counting though unseen, no way
// across land he has not seen, and the places of the way in order from his place to the target's.
// Run: node --test src/state/map-way.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { map_way_crossings, map_way_places } from './map-way.mjs';
import { game_new, game_set_entered } from './game.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';

const cell_of = (col, row) => row * MAP_W + col;

// A game that has been in the places `cells`.
function game_in(cells) {
  const game = game_new();
  for (const cell of cells) game_set_entered(game, cell);
  return game;
}

test('a way over places he has been in is the fewest crossings, the target unseen', () => {
  const game = game_in([cell_of(3, 3), cell_of(4, 3), cell_of(5, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(6, 3)), 3);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(3, 3)), 0);
});

test('a place he has not seen is not crossed', () => {
  const game = game_in([cell_of(3, 3), cell_of(5, 3)]);
  assert.equal(map_way_crossings(game, cell_of(3, 3), cell_of(6, 3)), -1);
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(6, 3), way), 0);
});

test('the way lists its places from his own to the target, both included', () => {
  const game = game_in([cell_of(3, 3), cell_of(3, 4), cell_of(4, 4)]);
  const way = new Int16Array(MAP_CELLS);
  assert.equal(map_way_places(game, cell_of(3, 3), cell_of(5, 4), way), 4);
  assert.deepEqual(Array.from(way.subarray(0, 4)), [cell_of(3, 3), cell_of(3, 4), cell_of(4, 4), cell_of(5, 4)]);
});

test('the way goes round the places he has not seen and not off the land', () => {
  const game = game_in([cell_of(0, 0), cell_of(0, 1), cell_of(1, 1)]);
  assert.equal(map_way_crossings(game, cell_of(0, 0), cell_of(2, 1)), 3);
  assert.equal(map_way_crossings(game, cell_of(0, 0), cell_of(MAP_W - 1, 0)), -1);
});
