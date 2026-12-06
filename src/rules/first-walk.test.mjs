// Unit tests of rules/first-walk.mjs: the first walk lasts until a pod is home, as far as the game holds what the reference's firstHome reads.
// Run: node --test src/rules/first-walk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { first_walk } from './first-walk.mjs';
import { game_new } from '../state/game.mjs';
import { dock_mibi_add } from '../state/dock.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

test('a new game is on its first walk', () => {
  assert.equal(first_walk(game_new()), 1);
});

test('a mibi ends it', () => {
  const g = game_new();
  dock_mibi_add(g.dock, 5, LOIKA_KIND, 0);
  assert.equal(first_walk(g), 0);
});

test('a pod the Station gave back, taken in or waiting for its place, ends it', () => {
  const taken = game_new();
  taken.dock.ret_seen = 2;
  assert.equal(first_walk(taken), 0);
  const waiting = game_new();
  waiting.dock.pend_n = 1;
  assert.equal(first_walk(waiting), 0);
});

test('a crate sealed in the Bay ends it: its pods go to the Station, whose tray the game cannot read', () => {
  const g = game_new();
  g.bay.count = 1;
  assert.equal(first_walk(g), 0);
});
