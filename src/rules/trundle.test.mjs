// Unit tests of the Untuva's trundling habit (rules/trundle.mjs): before each walk of her round she stands still for her tell, turns to her
// bush and takes her first steps; one for each stop; noted at the three ranges (a far note puts her bush on her page, a near one leaves
// her whisker, once); keeping still on her notes it only while her habit plays.
// Run: node --test src/rules/trundle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick, wild_curled } from './creatures.mjs';
import { note_take } from './note.mjs';
import { keep_still } from './keep.mjs';
import { her_fill, her_record_new } from './her.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { PART_FROM, PART_MORNING, PART_MIDDAY, DAY_PART_N } from '../data/day.mjs';
import { ROUND_EATING, ROUND_NAPPING, ROUND_AFTERNOON } from '../data/round.mjs';
import { ST_EAT, ST_FULL, ST_HAB } from '../data/creatures.mjs';
import { PART_AFTERNOON } from '../data/day.mjs';
import {
  HAB_NONE, HAB_TRUNDLE, HAB_NAP, ROW_TRUNDLE, HAB_SAMPLE, REC_KEPT, GOT_COAT, GOT_FACE, GOT_PLACE, BEATS,
  TRUNDLE_STOP_BIT,
} from '../data/habit.mjs';
import { NAP_DAY_BIT, NAP_CURL_BEAT } from '../data/nap.mjs';
import { HINT_FRUIT } from '../data/diet.mjs';
import { ITEM_WHISKER } from '../data/hold.mjs';
import {
  night_met_add, night_sleep_of, night_sleep_clear, night_rec, night_round_of, night_round_set, night_sleep_set,
} from '../state/night.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { habit_tell_line } from '../ui/habit-lines.mjs';

const BUSH_X = 9;
const BUSH_Y = 5;

function tick(s, times = 1) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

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
  assert.notEqual(s.pl.cr_hab[s.i], HAB_NONE);
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  tick(s, 2);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she stands still in her tell');
  assert.equal(night_sleep_of(s.g.night, TRUNDLER) & TRUNDLE_STOP_BIT[0], TRUNDLE_STOP_BIT[0]);
  tick(s, BEATS + 1);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  let ticks = 0;
  while ((night_round_of(s.g.night, TRUNDLER) & ROUND_EATING) === 0 && ticks++ < 60) tick(s);
  assert.ok((night_round_of(s.g.night, TRUNDLER) & ROUND_EATING) !== 0, 'she came to her bush and ate');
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

// Her afternoon meal is over this action: she stands eating beside her bush with one action left, and her round's record says so.
function nap_scene() {
  const s = trundle_scene();
  s.g.spent = PART_FROM[PART_AFTERNOON] + 60;
  s.pl.cr_x[s.i] = BUSH_X - 1;
  s.pl.cr_y[s.i] = BUSH_Y;
  s.pl.cr_st[s.i] = ST_EAT;
  s.pl.cr_t[s.i] = 1;
  night_round_set(s.g.night, TRUNDLER, ROUND_AFTERNOON | ROUND_EATING);
  return s;
}

test('a named Untuva\'s afternoon meal ends in her nap habit: a tell, four beats, lying from the second, then her pod', () => {
  const s = nap_scene();
  tick(s);
  assert.equal(s.pl.cr_st[s.i], ST_HAB);
  assert.equal(s.pl.cr_hab[s.i], HAB_NAP);
  assert.equal(night_sleep_of(s.g.night, TRUNDLER) & NAP_DAY_BIT, NAP_DAY_BIT);
  assert.equal(night_round_of(s.g.night, TRUNDLER) & ROUND_NAPPING, ROUND_NAPPING, 'her round\'s nap is kept over the beats');
  const at = [s.pl.cr_x[s.i], s.pl.cr_y[s.i]];
  let beat = -1;
  for (let k = 0; k < 12 && s.pl.cr_hab[s.i] === HAB_NAP; k++) {
    tick(s);
    if (s.pl.cr_hab[s.i] !== HAB_NAP) break;
    beat = s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i];
    assert.equal(wild_curled(s.g, s.i), beat >= NAP_CURL_BEAT ? 1 : 0, 'curled from her second beat');
    assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], at, 'she walks nowhere');
  }
  assert.equal(beat, BEATS - 1);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.equal(s.pl.cr_n, 0, 'she is her pod');
  assert.equal(night_round_of(s.g.night, TRUNDLER) & ROUND_NAPPING, ROUND_NAPPING);
});

test('a nap that is lost is no nap and no pod, and its round record is clear', () => {
  const s = nap_scene();
  tick(s, 2);
  assert.equal(s.pl.cr_hab[s.i], HAB_NAP);
  s.pl.cr_ease[s.i] = 2;
  tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.notEqual(s.pl.cr_st[s.i], ST_FULL);
  assert.equal(s.pl.cr_n, 1, 'no pod');
  assert.equal(night_round_of(s.g.night, TRUNDLER) & ROUND_NAPPING, 0);
});

test('an Untuva whose day\'s nap is spent naps as an unnamed one does, with no tell', () => {
  const s = nap_scene();
  night_sleep_set(s.g.night, TRUNDLER, NAP_DAY_BIT);
  tick(s);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE);
  assert.equal(night_round_of(s.g.night, TRUNDLER) & ROUND_NAPPING, ROUND_NAPPING);
});
