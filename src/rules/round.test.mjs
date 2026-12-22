// Unit tests of the Untuva's round (rules/round.mjs, with the nap and the Call it meets in rules/moment.mjs and rules/notice.mjs).
// Run: node --test src/rules/round.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { note_take } from './note.mjs';
import { keep_still } from './keep.mjs';
import { her_fill, her_record_new } from './her.mjs';
import { scene_of, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { ST_IDLE, ST_EAT, ST_FULL, ST_WATCH, ST_HAB, NAP_T } from '../data/creatures.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, DAY_PART_N } from '../data/day.mjs';
import { ROUND_MORNING, ROUND_AFTERNOON, ROUND_OVER, ROUND_EATING, ROUND_EAT_T } from '../data/round.mjs';
import {
  night_round_of, night_calmed_clear, night_sleep_set, night_sleep_of, night_sleep_clear, night_met_add, night_rec,
} from '../state/night.mjs';
import {
  HAB_NONE, HAB_TRUNDLE, ROW_TRUNDLE, HAB_SAMPLE, REC_KEPT, GOT_COAT, GOT_FACE, GOT_PLACE, BEATS, TRUNDLE_STOP_BIT,
} from '../data/habit.mjs';
import { HINT_FRUIT } from '../data/diet.mjs';
import { ITEM_WHISKER } from '../data/hold.mjs';
import { habit_tell_line } from '../ui/habit-lines.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { cheb } from './cheb.mjs';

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

test('after her afternoon stop she naps and her round is over; a round nap he sees end lays her pod, once', () => {
  const s = round_scene(2);
  s.g.spent = PART_FROM[PART_AFTERNOON] + 60;
  assert.ok(until(s, ST_EAT, 100) > 0);
  tick(s, ROUND_EAT_T);
  assert.equal(s.pl.cr_st[s.i], ST_FULL);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_OVER, ROUND_OVER);
  assert.equal(night_round_of(s.g.night, 40) & ROUND_AFTERNOON, ROUND_AFTERNOON);
  tick(s, NAP_T);
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  assert.equal(s.pl.pod.count, 1, 'he saw her wake: her pod');
  assert.equal(s.g.moment.sheds, 1);
});

test('a round nap he does not see lays no pod and counts for nothing', () => {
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

// ---------- her trundling habit (rules/trundle.mjs): before each walk of her round she stops, sniffs and sets off ----------
const TRUNDLER = 40;
const UNTUVA_NAME = (2 << 8) | 1;   // her kind in the high byte of her name's number

// A 24 x 11 place with a bush at (9, 5), a named Untuva (id 40) at (6, 3), him at the left edge, the clock a little into the morning.
function trundle_scene() {
  const p = place_hand(24, 11);
  place_hand_piece(p, 0, FEAT_BUSH, 1, BUSH_X, BUSH_Y);
  const s = scene_of(p);
  s.g.roster.count = 1;
  s.g.roster.id[0] = TRUNDLER;
  night_met_add(s.g.night, TRUNDLER, UNTUVA_NAME);
  const i = wild(s, { id: TRUNDLER, sp: 2, x: 6, y: 3 });
  s.g.spent = PART_FROM[PART_MORNING] + 60;
  game_notes_reset(s.g);
  return { ...s, i };
}

// Ticks until her habit has begun (at most `max` ticks).
function until_habit(s, max) {
  for (let k = 0; k < max && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s);
  return s.pl.cr_hab[s.i];
}

test('at her set-out moment she stops and tells for three actions, standing still, then plays four beats and walks on', () => {
  const s = trundle_scene();
  assert.equal(until_habit(s, 80), HAB_TRUNDLE);
  assert.equal(s.pl.cr_st[s.i], ST_HAB);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick(s, 2);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she stands still in her tell');
  assert.equal(night_sleep_of(s.g.night, TRUNDLER) & TRUNDLE_STOP_BIT[0], TRUNDLE_STOP_BIT[0]);
  tick(s, BEATS + 1);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  assert.equal(s.pl.cr_st[s.i], ST_IDLE);
  let ticks = 0;
  while (s.pl.cr_st[s.i] !== ST_EAT && ticks++ < 60) tick(s);
  assert.equal(s.pl.cr_st[s.i], ST_EAT, 'she came to her bush and ate');
});

test('one trundle for each stop: not again before the stop is made, and the next stop has its own', () => {
  const s = trundle_scene();
  assert.equal(until_habit(s, 80), HAB_TRUNDLE);
  tick(s, 3 + BEATS);
  tick(s, 40);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'no second trundle for the morning stop');
  s.g.spent = PART_FROM[PART_MIDDAY] + 60;
  s.pl.cr_x[s.i] = 6;   // she is away from the bush again (at it, her walk has no stop to trundle for)
  s.pl.cr_y[s.i] = 3;
  assert.equal(until_habit(s, 80), HAB_TRUNDLE, 'one for midday');
  assert.equal(night_sleep_of(s.g.night, TRUNDLER), TRUNDLE_STOP_BIT[0] | TRUNDLE_STOP_BIT[1]);
  night_sleep_clear(s.g.night);
  assert.equal(night_sleep_of(s.g.night, TRUNDLER), 0, 'the day clears them');
});

test('her tell line says she sniffs the air, by name when he knows it, and her habit by its name', () => {
  const names = new Uint16Array(64);
  names[TRUNDLER] = 2 << 8 | 1;
  const named = habit_tell_line({ msg_a: 7 | ((TRUNDLER + 1) << 3), msg_b: ROW_TRUNDLE, names, tell_away: 0 });
  assert.ok(named.endsWith(' sniffs the air · time for fruit · trundling to fruit · keep still to note it'), named);
  const plain = habit_tell_line({ msg_a: 0, msg_b: ROW_TRUNDLE, names, tell_away: 0 });
  assert.equal(plain, 'she sniffs the air · time for fruit · trundling to fruit · learned');
});

test('a note at each range: far puts her bush on her page, mid her coat, near her face and her whisker once', () => {
  const s = trundle_scene();
  until_habit(s, 80);
  game_set_pos(s.g, 6 + 8, 3);   // far (8 tiles)
  const far = note_take(s.g, s.lv, null, s.i);
  assert.notEqual(far, 0);
  assert.equal(night_rec(s.g.night, TRUNDLER, HAB_TRUNDLE) & GOT_PLACE, GOT_PLACE);
  const at = TRUNDLER * DAY_PART_N + 1;   // the morning
  assert.equal(s.g.her.keep_k[at], HINT_FRUIT);
  assert.equal(s.g.her.keep_y[at] * 256 + s.g.her.keep_x[at], BUSH_Y * 256 + BUSH_X);
  game_set_pos(s.g, 6 + 4, 3);   // mid
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, TRUNDLER, HAB_TRUNDLE) & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, 6 + 1, 3);   // near
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, TRUNDLER, HAB_TRUNDLE) & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.equal(s.g.hold.sample_item[0], ITEM_WHISKER);
  assert.equal(HAB_SAMPLE[ROW_TRUNDLE], ITEM_WHISKER);
  const rec = her_record_new();
  her_fill(rec, s.g, { land: new Uint8Array(64) }, TRUNDLER);
  assert.ok(rec.habit[HAB_TRUNDLE] !== 0, 'her page holds the habit');
  assert.equal(rec.keep_haunt[0], HINT_FRUIT, 'and the bush she keeps');
});

test('keeping still on an Untuva that plays her habit notes it; on one that does not, nothing', () => {
  const s = trundle_scene();
  game_set_pos(s.g, 6, 5);
  s.g.facing = 0;
  keep_still(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, TRUNDLER, HAB_TRUNDLE), 0, 'no habit plays: no note');
  until_habit(s, 80);
  keep_still(s.g, s.lv, null, s.i);
  assert.notEqual(night_rec(s.g.night, TRUNDLER, HAB_TRUNDLE), 0, 'her habit plays: noted');
});
