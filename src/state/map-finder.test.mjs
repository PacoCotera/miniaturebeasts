// Unit tests of state/map-finder.mjs and state/map-target.mjs: the named Loikas the finder steps through and the order of them
// (today's and the one in his place first, then nearest, a tie to the lower id), none for a Loika never seen, the ones the size shows,
// and the place a Loika target stands in.
// Run: node --test src/state/map-finder.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { finder_next, finder_distance } from './map-finder.mjs';
import { target_place } from './map-target.mjs';
import { game_new, game_set_cell, game_set_target, game_set_target_who } from './game.mjs';
import { her_seen_put } from './her.mjs';
import { MAP_W } from '../data/expedition.mjs';

const HOME = 5 * MAP_W + 5;
const everywhere = () => 1;

function game_on(days) {
  const game = game_new();
  game.days = days;
  game_set_cell(game, HOME, -1);
  return game;
}

// The ids the finder gives from the first, stepping `dir` for `steps` presses.
function walk(game, dir, steps, shown = everywhere) {
  const ids = [];
  for (let id = -1, i = 0; i < steps; i++) { id = finder_next(game, id, dir, shown); ids.push(id); }
  return ids;
}

test('no Loika to go to until one has been seen', () => {
  assert.equal(finder_next(game_on(3), -1, 1, everywhere), -1);
});

test('those seen today come first, then the rest, each nearest first, a tie to the lower id; round at the end', () => {
  const game = game_on(3);
  her_seen_put(game.her, 9, HOME + 4, 1, 0);                // earlier, 4 places east
  her_seen_put(game.her, 7, HOME + 1, 1, 0);                // earlier, 1 place east
  her_seen_put(game.her, 30, HOME + 3, 3, 0);              // today, 3 east
  her_seen_put(game.her, 12, HOME - MAP_W * 3, 3, 0);      // today, 3 north: ties 30, the lower id first
  her_seen_put(game.her, 20, HOME + 2, 3, 0);              // today, 2 east
  assert.deepEqual(walk(game, 1, 7), [20, 12, 30, 7, 9, 20, 12]);
  assert.equal(finder_next(game, 20, -1, everywhere), 9, 'back from the first goes round to the last');
  assert.equal(finder_next(game, 30, -1, everywhere), 12);
});

test('a Loika last seen in his own place is with those of today, however old the sighting', () => {
  const game = game_on(3);
  her_seen_put(game.her, 5, HOME + 1, 3, 0);
  her_seen_put(game.her, 6, HOME, 1, 0);
  assert.deepEqual(walk(game, 1, 2), [6, 5]);
});

test('a Loika the size does not show is passed over; one alone is the same each way', () => {
  const game = game_on(3);
  her_seen_put(game.her, 5, HOME + 1, 3, 0);
  her_seen_put(game.her, 6, HOME + 9, 3, 0);
  const near = (cell) => (cell < HOME + 5 ? 1 : 0);
  assert.deepEqual(walk(game, 1, 2, near), [5, 5]);
  assert.deepEqual(walk(game, -1, 2, near), [5, 5]);
  assert.equal(finder_next(game, -1, 1, () => 0), -1);
});

test('the distance is the larger of the places across and down', () => {
  const game = game_on(3);
  her_seen_put(game.her, 5, HOME + 2 * MAP_W + 1, 3, 0);
  assert.equal(finder_distance(game, 5), 2);
});

test('the target is the place, or the place the Loika was last seen in, and none when she has no sighting', () => {
  const game = game_on(3);
  assert.equal(target_place(game), -1);
  game_set_target(game, 130);
  assert.equal(target_place(game), 130);
  her_seen_put(game.her, 5, 140, 3, 0);
  game_set_target_who(game, 5);
  assert.equal(game.target, -1, 'a place and a Loika are never both');
  assert.equal(target_place(game), 140);
  her_seen_put(game.her, 5, 141, 3, 0);
  assert.equal(target_place(game), 141, 'she is seen elsewhere: the way follows her');
  game.her.seen_cell[5] = -1;
  assert.equal(target_place(game), -1);
  game_set_target(game, 130);
  assert.equal(game.target_who, -1, 'a place takes the Loika off');
});
