// Unit tests of the map's sign book (state/map-signs.mjs): what the sweep read shows for its turn and the one after, faded then, never in
// an explored place or the fog bank, and the cap that keeps the beat, the charge and the tracks to 40 % of the cells the map shows after
// the pods and skulls. Run: node --test src/state/map-signs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_sweep_put, game_set_entered } from './game.mjs';
import { dock_known_add } from './dock.mjs';
import { weather_bank_set, weather_in_bank } from './weather.mjs';
import { podw_put } from './hold.mjs';
import { strike_skull_set } from './strike.mjs';
import { known_signs } from './map-signs.mjs';
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM, SIGN_WARM, SIGN_BEAT, SIGN_BOLT, SIGN_TRACKS, SIGN_POD, SIGN_OLD } from '../data/map.mjs';

const shown = (g, cell) => known_signs(g)[cell];

test('tracks are shown while the reading is this turn\'s or the last, a kind is not known and the place is not explored', () => {
  const g = game_new();
  g.days = 10;
  game_sweep_put(g, 4, 0b110, 0, 10);
  assert.equal(shown(g, 4), SIGN_TRACKS);
  g.days = 11;
  assert.equal(shown(g, 4), SIGN_TRACKS | SIGN_OLD, 'the turn before, faded');
  g.days = 12;
  assert.equal(shown(g, 4), 0, 'two turns old');
  g.days = 11;
  dock_known_add(g.dock, 1);
  assert.equal(shown(g, 4), SIGN_TRACKS | SIGN_OLD, 'one kind is still not known');
  dock_known_add(g.dock, 2);
  assert.equal(shown(g, 4), 0, 'every kind is known');
  game_sweep_put(g, 5, 0b1, 0, 11);
  g.place[5].walked = 1;
  assert.equal(shown(g, 5), 0, 'an explored place');
  assert.equal(shown(g, 6), 0, 'no reading');
});

test('a slow beat and a charged stone show on the turn they were read and the one after, faded then', () => {
  const g = game_new();
  g.days = 7;
  game_sweep_put(g, 8, 0, SWEEP_BEAT | SWEEP_BOLT, 7);
  game_sweep_put(g, 9, 0, SWEEP_BEAT, 7);
  game_sweep_put(g, 10, 0, SWEEP_BOLT, 7);
  assert.deepEqual([shown(g, 8), shown(g, 9), shown(g, 10)], [SIGN_BEAT | SIGN_BOLT, SIGN_BEAT, SIGN_BOLT]);
  g.days = 8;
  assert.deepEqual([shown(g, 8), shown(g, 9), shown(g, 10)],
    [SIGN_BEAT | SIGN_BOLT | SIGN_OLD, SIGN_BEAT | SIGN_OLD, SIGN_BOLT | SIGN_OLD]);
  g.days = 9;
  assert.deepEqual([shown(g, 8), shown(g, 9), shown(g, 10)], [0, 0, 0]);
});

test('a warm stone is the hollow bolt, faded a turn later; the bolt of a place with both is the one drawn', () => {
  const g = game_new();
  g.days = 7;
  game_sweep_put(g, 11, 0, SWEEP_WARM, 7);
  assert.equal(shown(g, 11), SIGN_WARM);
  g.days = 8;
  assert.equal(shown(g, 11), SIGN_WARM | SIGN_OLD);
});

test('a reading from turn 0 is read as one', () => {
  const g = game_new();
  game_sweep_put(g, 3, 0, SWEEP_BOLT, 0);
  assert.equal(shown(g, 3), SIGN_BOLT);
});

test('nothing hidden is left to sign in an explored place, and the fog bank hides what is in it', () => {
  const g = game_new();
  g.days = 3;
  game_sweep_put(g, 100, 0b1, SWEEP_BEAT | SWEEP_BOLT, 3);
  game_sweep_put(g, 101, 0, SWEEP_BEAT, 3);
  g.place[101].walked = 1;
  assert.equal(shown(g, 100), SIGN_TRACKS | SIGN_BEAT | SIGN_BOLT);
  assert.equal(shown(g, 101), 0, 'explored');
  weather_bank_set(g.weather, { x: 4.5, y: 6.5, dx: 0, dy: 0, at: 0 });   // cell 100 is column 4, row 6 of the map
  assert.equal(weather_in_bank(g.weather, g.acts, 100), 1, 'the bank is on that cell');
  assert.equal(shown(g, 100), 0);
});

// A game with `revealed` cells shown on the map, the first ones, and a reading of one sign in each cell of `cells`.
function game_with(revealed, cells, signs) {
  const g = game_new();
  for (let cell = 0; cell < revealed; cell++) g.rev[cell] = 1;
  for (const cell of cells) game_sweep_put(g, cell, 0, signs, 0);
  return g;
}

test('the book keeps three entries when few cells are shown, the beats first, then the charges, each by cell', () => {
  const g = game_with(7, [30, 31, 32], SWEEP_BOLT);
  game_sweep_put(g, 40, 0, SWEEP_BEAT, 0);
  game_sweep_put(g, 20, 0b1, 0, 0);
  const signs = known_signs(g);
  assert.deepEqual([signs[40], signs[30], signs[31], signs[32], signs[20]], [SIGN_BEAT, SIGN_BOLT, SIGN_BOLT, 0, 0],
    'the beat, then the charges of cells 30 and 31');
});

test('a warm and a charged place compete for a slot: the charged one shows; a warm and a tracks place: the tracks show', () => {
  const g = game_with(7, [30], SWEEP_WARM);
  game_sweep_put(g, 31, 0, SWEEP_BOLT, 0);
  game_sweep_put(g, 32, 0, SWEEP_WARM, 0);
  game_sweep_put(g, 33, 0, SWEEP_WARM, 0);
  assert.deepEqual([30, 31, 32, 33].map((c) => known_signs(g)[c]),
    [SIGN_WARM, SIGN_BOLT, SIGN_WARM, 0], 'three slots: bolt first, then the warm ones');
  const h = game_with(7, [30, 32], SWEEP_WARM);
  game_sweep_put(h, 31, 0, SWEEP_BOLT, 0);
  game_sweep_put(h, 33, 0, SWEEP_WARM, 0);
  assert.deepEqual([30, 31, 32, 33].map((c) => known_signs(h)[c]), [SIGN_WARM, SIGN_BOLT, SIGN_WARM, 0], 'the bolt keeps its slot');
  const t = game_with(7, [30], SWEEP_WARM);
  game_sweep_put(t, 20, 0b1, 0, 0);
  game_sweep_put(t, 21, 0b1, 0, 0);
  game_sweep_put(t, 22, 0b1, 0, 0);
  assert.deepEqual([30, 20, 21, 22].map((c) => known_signs(t)[c]), [0, SIGN_TRACKS, SIGN_TRACKS, SIGN_TRACKS], 'tracks before warm');
});

test('the cap is 40 % of the cells the map shows, rounded down', () => {
  const cells = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109];
  assert.equal(known_signs(game_with(20, cells, SWEEP_BOLT)).filter((v) => v !== 0).length, 8);
  assert.equal(known_signs(game_with(24, cells, SWEEP_BOLT)).filter((v) => v !== 0).length, 9, '40 % of 24 is 9.6');
  assert.equal(known_signs(game_with(100, cells, SWEEP_BOLT)).filter((v) => v !== 0).length, 10, 'every one fits');
});

test('a pod found or a skull shows whatever the cap, takes a place of it, and shows what else its cell holds', () => {
  const g = game_with(7, [30, 31, 32], SWEEP_BOLT);
  game_set_entered(g, 50);
  podw_put(g.place[50].pod, 3, 3, 0, 0);
  strike_skull_set(g.strike, 60);
  game_sweep_put(g, 50, 0, SWEEP_BEAT, 0);
  const signs = known_signs(g);
  assert.equal(signs[50], SIGN_POD | SIGN_BEAT, 'the pod found shows the beat of its cell too');
  assert.equal(signs[60], 0, 'a skull is no sign of the reach view');
  assert.deepEqual([signs[30], signs[31], signs[32]], [SIGN_BOLT, 0, 0], 'two of the three places are taken by the pod and the skull');
});
