// Unit tests of the Untuva's round (rules/round.mjs, with the nap and the Call it meets in rules/moment.mjs and rules/notice.mjs).
// Run: node --test src/rules/round.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_IDLE, ST_EAT, ST_FULL, ST_WATCH, NAP_T } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK } from '../data/day.mjs';
import { ROUND_MORNING, ROUND_MIDDAY, ROUND_AFTERNOON, ROUND_OVER, ROUND_EATING, ROUND_EAT_T } from '../data/round.mjs';
import { night_round_of, night_calmed_clear, night_sleep_set } from '../state/night.mjs';
import { game_set_pos } from '../state/game.mjs';
import { podw_put, podw_set_buried } from '../state/hold.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { cheb } from './cheb.mjs';
import { front_pod_at } from './front.mjs';

const BUSH_X = 9;
const BUSH_Y = 5;

// A 24 x 11 place with a bush at (9, 5) and a second at (12, 5) when `two`, an Untuva (id 40) at (6, 3) and him at the left edge. Her
// trundle of each stop is made already (her day's record, night.sleep), so these tests are of her round alone (rules/trundle.test.mjs).
function round_scene(bushes) {
  const p = place_hand(24, 11);
  for (let k = 0; k < bushes; k++) place_hand_piece(p, 0, FEAT_BUSH, 1 + k, BUSH_X + 3 * k, BUSH_Y);
  const s = scene_of(p);
  s.g.roster.count = 1;
  s.g.roster.id[0] = 40;
  night_sleep_set(s.g.night, 40, 7);
  const i = wild(s, { id: 40, sp: 2, x: 6, y: 3 });
  return { ...s, i };
}

function tick(s, times = 1, step = step_of(0, GAIT_CREEP, { waiting: 1 })) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step);
  }
}

// Ticks until the state is `st` (at most `max` ticks); returns how many it took, or -1.
function until(s, st, max) {
  for (let k = 0; k < max; k++) {
    if (s.pl.cr_st[s.i] === st) return k;
    tick(s);
  }
  return -1;
}

test('in the morning she sets out, walks to the bush at half pace, stands beside it and eats, then is idle (no nap)', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  tick(s, 3);
  assert.equal(s.pl.cr_x[s.i], 6, 'not yet set out');
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  const took = until(s, ST_EAT, 80);
  assert.ok(took > 0, 'she came to the bush');
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], BUSH_X, BUSH_Y) <= 1);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_MORNING, ROUND_MORNING);
  assert.equal(s.pl.cr_t[s.i], ROUND_EAT_T);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  tick(s, 40);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'one stop a part');
});

test('she walks one tile every second action', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  const from = s.pl.cr_x[s.i] + s.pl.cr_y[s.i];
  tick(s, 4);
  const moved = Math.abs(s.pl.cr_x[s.i] + s.pl.cr_y[s.i] - from);
  assert.ok(moved <= 2, 'at most two tiles in four actions');
  assert.ok(moved >= 1);
});

test('after her afternoon stop she naps and her round is over; a round nap he sees end is her wake, and lays no pod', () => {
  const s = round_scene(2);
  s.g.spent = PART_FROM[PART_AFTERNOON] + 60;
  assert.ok(until(s, ST_EAT, 100) > 0);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_OVER, ROUND_OVER);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_AFTERNOON, ROUND_AFTERNOON);
  tick(s, NAP_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  assert.equal(s.pl.pod.count, 0, 'nothing lays a pod: a named one would have been her pod while she slept');
});

test('a round nap he does not see counts for nothing', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_AFTERNOON] + 60;
  assert.ok(until(s, ST_EAT, 100) > 0);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
  game_set_pos(s.g, 23, 10);   // off the screen
  tick(s, NAP_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  assert.equal(s.pl.pod.count, 0);
  assert.equal(s.g.moment.sheds, 0);
});

test('with the expedition\'s pod used she still naps, and leaves none', () => {
  const s = round_scene(1);
  s.g.moment.sheds = 1;
  s.g.spent = PART_FROM[PART_AFTERNOON] + 60;
  assert.ok(until(s, ST_EAT, 100) > 0);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
  tick(s, NAP_T);
  assert.equal(s.pl.pod.count, 0);
});

test('no bush in the place: no round, she lives as before', () => {
  const s = round_scene(0);
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  tick(s, 60);
  assert.notEqual(s.pl.cr_st[s.i], ST_EAT);
  assert.equal(night_round_of(s.g.night, 40), 0);
});

test('no round at dusk, and none in the rain-free dawn: only morning, midday and afternoon', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_DUSK] + 20;
  tick(s, 40);
  assert.notEqual(s.pl.cr_st[s.i], ST_EAT);
});

test('a fruit he put down is her meal and her nap, and ends her round for the day', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_MORNING] + 1;
  fruit_add(s.pl.fruit, 10, 5, 1);
  game_set_pos(s.g, 4, 5);
  assert.ok(until(s, ST_EAT, 40) >= 0);
  tick(s, 2);
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_OVER, ROUND_OVER);
  tick(s, NAP_T);
  s.g.spent = PART_FROM[PART_MIDDAY] + 100;
  tick(s, 40);
  assert.equal(night_round_of(s.g.night, 40) & 2, 0, 'no midday stop');
});

test('his Call makes an Untuva look up, with no "!", and a napping one sleeps through it', () => {
  const s = round_scene(1);
  s.pl.cr_x[s.i] = 5;
  s.pl.cr_y[s.i] = 5;
  s.g.spent = PART_FROM[PART_DUSK] + 20;
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { reach: 5, waiting: 1 }));
  assert.equal(s.pl.cr_st[s.i], ST_WATCH);
  s.pl.cr_st[s.i] = ST_FULL;
  s.pl.cr_t[s.i] = NAP_T;
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { reach: 5, waiting: 1 }));
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
});

test('a visitor (an id past the table) keeps no round: no meals and no naps all morning', () => {
  const s = round_scene(1);
  s.pl.cr_id[s.i] = 1000040;
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  for (let k = 0; k < 120; k++) {
    tick(s);
    assert.notEqual(s.pl.cr_st[s.i], ST_EAT);
    assert.notEqual(s.pl.cr_st[s.i], ST_FULL);
  }
  assert.equal(night_round_of(s.g.night, 1000040), 0);
});

test('the day\'s clear keeps a meal in progress: back on a later day it goes on as her round, not as a fruit meal', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  assert.ok(until(s, ST_EAT, 100) > 0);
  night_calmed_clear(s.g.night);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_EATING, ROUND_EATING);
  game_set_pos(s.g, 23, 10);   // off the screen
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'her round\'s meal ends idle; a fruit meal would be followed by a nap');
  assert.equal(night_round_of(s.g.night, 40), 0);
  assert.equal(s.pl.pod.count, 0);
});

// A buried pod in the place (the Hills', rules/pods.mjs): her midday stop is a tile beside it in place of her bush, face down
// until the part ends.
test('a buried pod in the place: her midday stop is beside it, held to the end of the part; her bush stays the other stops', () => {
  const s = round_scene(1);
  podw_put(s.pl.pod, 14, 8, 0, 0);
  podw_set_buried(s.pl.pod, 0, 1, 1);
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  const morning = until(s, ST_EAT, 80);
  assert.ok(morning >= 0 && cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], BUSH_X, BUSH_Y) <= 1, 'the morning stop is the bush');
  s.g.spent = PART_FROM[PART_MIDDAY] + 60;
  tick(s, ROUND_EAT_T + 1);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  assert.ok(until(s, ST_EAT, 120) >= 0, 'she came to the pod');
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], 14, 8) === 1, 'beside it, not on it');
  assert.equal(night_round_of(s.g.night, 40) & ROUND_MIDDAY, ROUND_MIDDAY);
  assert.equal(front_pod_at(s.g, 14, 8), 0, 'she shows him where it lies: he may dig it');
  tick(s, 60);
  assert.equal(s.pl.cr_st[s.i], ST_EAT, 'still face down in the midday');
  s.g.spent = PART_FROM[PART_AFTERNOON] + 1;
  tick(s, ROUND_EAT_T + 1);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE, 'her part is over');
  assert.equal(front_pod_at(s.g, 14, 8), -1, 'nothing shows it again');
});

test('no buried pod in the place: her midday stop is her bush as before', () => {
  const s = round_scene(1);
  s.g.spent = PART_FROM[PART_MIDDAY] + 60;
  assert.ok(until(s, ST_EAT, 80) >= 0);
  assert.ok(cheb(s.pl.cr_x[s.i], s.pl.cr_y[s.i], BUSH_X, BUSH_Y) <= 1);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
});
