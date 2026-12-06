// Unit tests of a creature's flight (rules/flight.mjs): the run its row gives, two tiles an action away from him, a creature that is cornered,
// and a creature from an older save that has no count of tiles. Kinds used: Untuva (row 2, flees 1 tile) and Tuikis (row 1, flees 2).
// Run: node --test src/rules/flight.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { flight_start, flight_act } from './flight.mjs';
import { scene, wild } from './wild-scene.test.mjs';
import { NO_FLIGHT, ST_FLEE, ST_WATCH, WATCH_T } from '../data/creatures.mjs';
import { SP_FLEE } from '../data/species.mjs';

const TUIKIS = 1;
const UNTUVA = 2;

test('a creature runs its kind\'s distance, a tile more than the row, in actions of two tiles', () => {
  for (const sp of [TUIKIS, UNTUVA]) {
    const s = scene(20, 11);
    const i = wild(s, { id: 40, sp, x: 5, y: 5 });
    flight_start(s.g, s.lv, i);
    const run = SP_FLEE[sp] + 1;
    assert.deepEqual([s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [ST_FLEE, Math.ceil(run / 2), run], 'kind ' + sp);
  }
});

test('it steps away from him, two tiles an action, and watches when its time is up', () => {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp: TUIKIS, x: s.g.x + 1, y: s.g.y });
  flight_start(s.g, s.lv, i);
  flight_act(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [s.g.x + 3, s.g.y, ST_FLEE, 1, 1]);
  flight_act(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [s.g.x + 4, ST_WATCH, WATCH_T, 0], 'one tile left to run');
});

test('it does not leave his view', () => {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp: TUIKIS, x: s.g.x + 6, y: s.g.y });
  flight_start(s.g, s.lv, i);
  flight_act(s.g, s.lv, i);
  assert.equal(s.pl.cr_x[i], s.g.x + 6, 'it keeps to the 6 tiles of the window and slides along the edge or stays');
});

test('a creature with nowhere to go stays where it is and still watches in the end', () => {
  const s = scene(20, 1);
  const i = wild(s, { id: 40, sp: UNTUVA, x: 19, y: 0 });
  s.g.x = 18;
  flight_start(s.g, s.lv, i);
  flight_act(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_y[i], s.pl.cr_st[i]], [19, 0, ST_WATCH]);
});

test('a creature from an older save, with no count of tiles, runs two actions of two then one by its timer', () => {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp: UNTUVA, x: s.g.x + 1, y: s.g.y, st: ST_FLEE, timer: 2, fl: NO_FLIGHT });
  flight_act(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_st[i], s.pl.cr_t[i], s.pl.cr_fl[i]], [s.g.x + 3, ST_FLEE, 1, NO_FLIGHT]);
  flight_act(s.g, s.lv, i);
  assert.deepEqual([s.pl.cr_x[i], s.pl.cr_st[i]], [s.g.x + 4, ST_WATCH], 'its last action is one tile');
});
