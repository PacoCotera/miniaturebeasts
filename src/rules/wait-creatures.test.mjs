// Unit tests of rules/wait-creatures.mjs and the words ui/wait-lines.mjs makes of its parts: what a wait says the creatures in view did.
// Run: node --test src/rules/wait-creatures.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wait_creatures_before, wait_creatures_diff, wait_creatures_part } from './wait-creatures.mjs';
import { wait_lines } from '../ui/wait-lines.mjs';
import { CREATURE_SHIFT } from '../data/wait-words.mjs';
import { ST_IDLE, ST_EAT, ST_WATCH, ST_SEEK } from '../data/creatures.mjs';
import { game_new, game_set_pos, game_set_cell, game_here } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_state, game_cr_move, game_cr_calm } from '../state/creature-turn.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const LOIKA = 0;
const TUIKIS = 1;
const UNTUVA = 2;

function scene() {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 7, 5);
  dock_known_add(g.dock, LOIKA);
  dock_known_add(g.dock, TUIKIS);
  return g;
}

function add(g, id, sp, x, y) {
  return game_cr_add(g, cr_spec({ id, sp, x, y }));
}

// What the wait said: the diff's parts in the message numbers the wait makes.
function said(g) {
  const n = wait_creatures_diff(g);
  const st = { msg_a: wait_creatures_part(0) << CREATURE_SHIFT, msg_b: wait_creatures_part(1) << CREATURE_SHIFT };
  return n === 0 ? '' : wait_lines(st);
}

test('a creature of a known kind that steps is a wander; nothing changed says nothing', () => {
  const g = scene();
  const i = add(g, 10, LOIKA, 5, 5);
  wait_creatures_before(g);
  assert.equal(said(g), '');
  game_cr_move(g, i, 6, 5, 1);
  assert.equal(said(g), 'The Loika wanders');
});

test('those that did the same are one part with a count and the kind\'s plural', () => {
  const g = scene();
  const a = add(g, 10, LOIKA, 3, 5);
  const b = add(g, 11, LOIKA, 4, 4);
  wait_creatures_before(g);
  game_cr_state(g, a, ST_EAT, 2);
  game_cr_state(g, b, ST_EAT, 2);
  assert.equal(said(g), 'Two Loikas are eating');
});

test('a kind that does not take fruit (the Tuikis at the dew) is never said to seek, eat or finish a meal', () => {
  const g = scene();
  const i = add(g, 10, TUIKIS, 3, 5);
  wait_creatures_before(g);
  game_cr_state(g, i, ST_SEEK, 2);
  assert.equal(said(g), '');
  wait_creatures_before(g);
  game_cr_state(g, i, ST_EAT, 2);
  assert.equal(said(g), '');
  wait_creatures_before(g);
  game_cr_state(g, i, ST_IDLE, 0);
  assert.equal(said(g), '');
});

test('a kind the Station has not identified is named as the box names it, and groups by its own kind; one coming into view is "a"', () => {
  const g = scene();
  wait_creatures_before(g);
  add(g, 12, UNTUVA, 4, 5);
  assert.equal(said(g), 'An Untuva comes into view');
  const h = scene();
  wait_creatures_before(h);
  add(h, 12, UNTUVA, 4, 5);
  add(h, 13, UNTUVA, 4, 6);
  assert.equal(said(h), 'Two Untuvas come into view');
  const k = scene();
  wait_creatures_before(k);
  add(k, 12, UNTUVA, 4, 5);
  add(k, 13, UNTUVA + 1, 4, 6);
  assert.equal(said(k), 'An Untuva comes into view · a Hiljan comes into view');
});

test('back to its routine uses the kind\'s words, identified or not; the wanders come last and only two are said', () => {
  const g = scene();
  const watching = add(g, 10, LOIKA, 5, 5);
  const wandering = add(g, 11, TUIKIS, 3, 5);
  const unknown = add(g, 12, UNTUVA, 2, 5);
  const seeker = add(g, 13, TUIKIS + 10, 1, 5);
  game_cr_state(g, watching, ST_WATCH, 2);
  game_cr_state(g, unknown, ST_WATCH, 2);
  wait_creatures_before(g);
  game_cr_state(g, watching, ST_IDLE, 0);
  game_cr_move(g, wandering, 3, 6, 1);
  game_cr_state(g, unknown, ST_IDLE, 0);
  game_cr_state(g, seeker, ST_SEEK, 3);
  assert.equal(said(g), 'The Loika grazes again · the Untuva potters about again');
});

test('one that hides is "ducks into a hole"', () => {
  const g = scene();
  const hider = add(g, 10, LOIKA, 5, 5);
  wait_creatures_before(g);
  game_here(g).cr_hide[hider] = 1;
  assert.equal(said(g), 'The Loika ducks into a hole');
});

test('one who stands at the top of the quiet count is still settling', () => {
  const g = scene();
  const i = add(g, 10, LOIKA, 5, 5);
  game_cr_calm(g, i, 15);
  wait_creatures_before(g);
  game_cr_calm(g, i, 15);
  assert.equal(said(g), 'The Loika settles a little more');
});
