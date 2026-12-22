// Unit tests of kind_told (rules/told.mjs): has he been told a kind on screen. Made-up kind numbers.
// Run: node --test src/rules/told.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { kind_told } from './told.mjs';
import { game_new } from '../state/game.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { trip_met_add } from '../state/bay.mjs';

test('a kind is told when the walk met it or the Station knows it, and not otherwise', () => {
  const game = game_new();
  assert.equal(kind_told(game, 2), 0);          // not told
  trip_met_add(game.trip, 2);
  assert.equal(kind_told(game, 2), 1);          // met on the walk
  dock_known_add(game.dock, 3);
  assert.equal(kind_told(game, 3), 1);          // known at the Station
  assert.equal(kind_told(game, 99), 0);         // an unnamed kind number
});
