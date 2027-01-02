// Unit tests of rules/watch.mjs: who the watch view is about, the step nearer or farther, and what the view reads of her.
// Run: node --test src/rules/watch.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { note_take, note_pending } from './note.mjs';
import { habit_to_watch, keep_beat } from './keep.mjs';
import { watch_who, watch_slot, watch_step, watch_read, watch_sample, WATCH_NONE } from './watch.mjs';
import { game_new, game_set_pos, game_here, game_set_carry } from '../state/game.mjs';
import { night_met_add, night_fed_add } from '../state/night.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_move } from '../state/creature-turn.mjs';
import { game_cr_hab_start, game_cr_hab_step } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { ACT_UP, ACT_RIGHT, ACT_DOWN, ACT_LEFT } from '../data/codes.mjs';
import { HAB_SHAKE, NOTE_B_ITEM, HAB_SLEEP, HAB_NONE, RANGE_FAR, RANGE_MID, RANGE_NEAR, GOT_COAT, GOT_FACE, GOT_PLACE } from '../data/habit.mjs';
import { STAY_NEAR } from '../data/ease.mjs';
import { SP_UNTUVA, SP_LOIKA } from '../data/species.mjs';
import { COST_WAIT } from '../data/day.mjs';
import { SAMPLE_NONE, SAMPLE_TAKEN, SAMPLE_COME } from '../data/watch.mjs';

const ID = 8;

// A named Loika at (10, 5) playing the sleep habit with a tell of 2, him at (px, py) by day in clear air.
function scene(px, py = 5) {
  const g = game_new();
  game_set_pos(g, px, py);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 10, y: 5, wary: 50, drive: 60 }));
  night_met_add(g.night, ID, 1);
  game_cr_hab_start(g, i, HAB_SLEEP, 0, 2);
  return { g, i, lv: level_make(place_hand(20, 16), Uint8Array.from([0, 1])) };
}

test('she is found while her habit plays in sight, and not once it has ended', () => {
  const s = scene(6);
  assert.equal(watch_slot(s.g, ID), s.i);
  assert.equal(watch_slot(s.g, ID + 1), WATCH_NONE);
  game_here(s.g).cr_hab[s.i] = HAB_NONE;
  assert.equal(watch_slot(s.g, ID), WATCH_NONE);
});

test('nearer is a step toward her along the longer distance, farther the way back', () => {
  const s = scene(6, 5);
  assert.equal(watch_step(s.g, s.i, true), ACT_RIGHT);
  assert.equal(watch_step(s.g, s.i, false), ACT_LEFT);
  game_set_pos(s.g, 10, 1);
  assert.equal(watch_step(s.g, s.i, true), ACT_DOWN);
  assert.equal(watch_step(s.g, s.i, false), ACT_UP);
});

test('the view reads her range, the tiles, what a note gives, the beat and the stay', () => {
  const s = scene(2);   // 8 tiles
  let out = watch_read(s.g, s.lv, s.i);
  assert.deepEqual([out.hab, out.id, out.tiles, out.range, out.gives, out.stay], [HAB_SLEEP, ID, 8, RANGE_FAR, GOT_PLACE, -1]);
  assert.equal(out.beat, -2, 'in her tell, before the first beat');
  game_set_pos(s.g, 6, 5);   // 4 tiles
  out = watch_read(s.g, s.lv, s.i);
  assert.deepEqual([out.range, out.gives], [RANGE_MID, GOT_COAT]);
  game_set_pos(s.g, 9, 5);   // 1 tile
  out = watch_read(s.g, s.lv, s.i);
  assert.deepEqual([out.range, out.gives], [RANGE_NEAR, GOT_FACE]);
  assert.ok(out.stay >= 0 && STAY_NEAR >= 1, 'the stay counts within 2 tiles');
  game_cr_hab_step(s.g, s.i);
  game_cr_hab_step(s.g, s.i);
  game_cr_hab_step(s.g, s.i);
  out = watch_read(s.g, s.lv, s.i);
  assert.equal(out.beat, 1, 'three actions in, one past the tell of 2: the second beat, counted from 0');
});

test('no stay is said where her count does not run: a kind without a routine, a Loika fed today', () => {
  const s = scene(9);   // 1 tile, in the range where a Loika's stay counts
  assert.ok(watch_read(s.g, s.lv, s.i).stay >= 0, 'a kind that keeps a routine says its stay');
  s.g.night.name_no[ID] = (SP_UNTUVA << 8) | 1;   // the name number carries the kind
  assert.equal(watch_read(s.g, s.lv, s.i).stay, -1);
  s.g.night.name_no[ID] = (SP_LOIKA << 8) | 1;
  night_fed_add(s.g.night, ID);   // a fed Loika runs no stay (ease.mjs hears): the field's own test says none
  assert.equal(watch_read(s.g, s.lv, s.i).stay, -1);
});

test('the card says the sample taken, to come for, or nothing', () => {
  const took = 2 << NOTE_B_ITEM;
  assert.equal(watch_sample(HAB_SLEEP, RANGE_NEAR, took), SAMPLE_TAKEN);
  assert.equal(watch_sample(HAB_SLEEP, RANGE_MID, 0), SAMPLE_COME);
  assert.equal(watch_sample(HAB_SLEEP, RANGE_NEAR, 0), SAMPLE_NONE);
  assert.equal(watch_sample(HAB_NONE, RANGE_MID, 0), SAMPLE_NONE);
  assert.equal(watch_sample(HAB_SHAKE, RANGE_MID, 0), SAMPLE_NONE);
});

test('the green key opens the view only while a note of her habit at her range is still to make', () => {
  const s = scene(6);
  const g = s.g;
  assert.equal(note_pending(g, s.i), 1);
  note_take(g, s.lv, null, s.i);
  assert.equal(note_pending(g, s.i), 0);   // noted at this range: nothing left to learn by watching, the key keeps still instead
  assert.equal(habit_to_watch(g, s.i), 0);
  game_set_pos(g, 9, 5);   // another range is a new note
  assert.equal(note_pending(g, s.i), 1);
});

test('a habit never noted can be watched from a range a plain sight noted today, until it is noted', () => {
  const g = game_new();
  game_set_pos(g, 7, 5);   // mid
  const i = game_cr_add(g, cr_spec({ id: ID, x: 10, y: 5, wary: 50, drive: 60 }));
  night_met_add(g.night, ID, 1);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  note_take(g, lv, null, i);   // a plain sight at mid range (her light moves her a tile)
  game_cr_move(g, i, 10, 5, 0);   // she is back at her tile, so the range is still mid when her habit starts
  game_cr_hab_start(g, i, HAB_SHAKE, 0, 2);   // her habit starts
  assert.equal(note_pending(g, i), 1);
  assert.equal(habit_to_watch(g, i), 1);
  note_take(g, lv, null, i);   // the habit is noted at this range
  assert.equal(note_pending(g, i), 0);
  assert.equal(habit_to_watch(g, i), 0);   // the bar offers keeping still again
  game_set_pos(g, 8, 5);   // one step nearer is a range not yet noted
  assert.equal(note_pending(g, i), 1);
});

test('the beat of a dimmed Note key is one wait: her play goes on and no note is made', () => {
  const s = scene(6);
  note_take(s.g, s.lv, null, s.i);
  const rows = s.g.book.count;
  const before = s.g.spent;
  keep_beat(s.g, s.lv, null);
  assert.equal(s.g.spent - before, COST_WAIT);
  assert.equal(game_here(s.g).cr_hab[s.i], HAB_SLEEP);   // the play is not over
  assert.equal(s.g.book.count, rows);
});

test('the view opens on her with fruit in the hand too: the fruit stays, and her habit is noted', () => {
  const s = scene(6);
  s.lv.veilable.fill(0);
  assert.equal(watch_who(s.g, s.lv, null), s.i);
  game_set_carry(s.g, 1);
  assert.equal(watch_who(s.g, s.lv, null), s.i);
  assert.ok(note_pending(s.g, s.i) === 1);
  assert.equal(s.g.carry, 1);
});
