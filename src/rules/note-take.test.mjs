// Unit tests of note_take (rules/note.mjs): the note in the reference's order. A first note gives 1 Data and her record; a later one the day's
// sighting; a repeat writes nothing and spends nothing; a stirred sleeper's near note leaves no keepsake and does not use up the range; a full
// satchel leaves the keepsake in the world and says so; a plain sight leaves calm's whisker first, then sleep's claw.
// Run: node --test src/rules/note-take.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { note_take, note_pending } from './note.mjs';
import { creatures_rt_part } from './night.mjs';
import { game_new, game_set_pos, game_light_spend, game_notes_reset } from '../state/game.mjs';
import { night_met_add, night_sleep_set, night_rec, night_noted_has } from '../state/night.mjs';
import { hold_sample_put } from '../state/hold.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY } from '../data/creatures.mjs';
import { EASE_UP } from '../data/ease.mjs';
import { ITEM_WHISKER, ITEM_CLAW, ITEM_TUFT, SATCHEL, STACK, MAT_D } from '../data/hold.mjs';
import { COST_WAIT } from '../data/day.mjs';
import { BOOK_HABIT, BOOK_NEAR, BOOK_FIND } from '../data/log.mjs';
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, DAY_PLAYED, GOT_COAT, GOT_FACE, GOT_PLACE, REC_NOTED, REC_KEPT, NOTED_STILL, NOTED_SLEEPER, NOTED_SIGHT, RANGE_FAR,
  RANGE_MID, RANGE_NEAR, NOTE_B_FIRST, NOTE_B_SIGHTING, NOTE_B_ITEM, NOTE_B_NO_ROOM, NOTE_B_GIVES, NOTE_B_MADE, NOTE_B_STIRRED,
} from '../data/habit.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { game_cr_ease_set, game_cr_hab_start } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;

// A named Loika at (5, 5) in an open place, him at (px, 5); `spent` the clock. At dusk or night she is curled at her bed and her sleep is
// recorded as played, so she is a sleeper.
function scene(px, spent = 300, sleeper = 0) {
  const g = game_new();
  game_set_pos(g, px, 5);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  night_met_add(g.night, ID, 1);
  if (sleeper === 1) {
    for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, s === SLOT_BED ? 0 : NO_SITE);
    game_cr_go(g, i, creatures_rt_part(spent, 1), 5 * TILE_KEY + 5);
    night_sleep_set(g.night, ID, DAY_PLAYED);
  }
  game_notes_reset(g);
  return { g, i, lv: level_make(place_hand(20, 16), blocked) };
}
const bit = (b, n) => (b >> n) & 1;
const row_kinds = (g) => Array.from(g.book.kind.subarray(0, g.book.count));

test('a first note from near gives 1 Data, her face, the record and the whisker, and writes the near row and the find row', () => {
  const s = scene(6);
  const b = note_take(s.g, s.lv, null, s.i);
  assert.equal(bit(b, NOTE_B_MADE), 1);
  assert.equal(s.g.hold.mat[MAT_D], 1);
  assert.equal((b >> NOTE_B_GIVES) & 7, GOT_FACE);
  assert.equal(bit(b, NOTE_B_FIRST), 1);
  assert.equal((b >> NOTE_B_ITEM) & 7, ITEM_WHISKER);
  assert.equal(night_rec(s.g.night, ID, HAB_NONE), GOT_FACE | REC_NOTED);
  assert.equal(night_rec(s.g.night, ID, HAB_CALM) & REC_KEPT, REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.deepEqual(row_kinds(s.g), [BOOK_NEAR, BOOK_FIND]);
  assert.equal(s.g.spent, 300 + COST_WAIT);
});

test('a later note gives the day\'s sighting once; the first note of the habit gave its Data', () => {
  const s = scene(6);
  note_take(s.g, s.lv, null, s.i);   // near: first
  game_set_pos(s.g, 9, 5);   // mid
  const b = note_take(s.g, s.lv, null, s.i);
  assert.equal(bit(b, NOTE_B_FIRST), 0);
  assert.equal(bit(b, NOTE_B_SIGHTING), 1);
  assert.equal(s.g.hold.mat[MAT_D], 2);
  assert.equal(night_noted_has(s.g.night, ID, NOTED_SIGHT), 1);
  game_set_pos(s.g, 15, 5);   // far
  const c = note_take(s.g, s.lv, null, s.i);
  assert.equal(bit(c, NOTE_B_SIGHTING), 0);
  assert.equal(s.g.hold.mat[MAT_D], 2);
  assert.equal((c >> NOTE_B_GIVES) & 7, GOT_PLACE);
  assert.deepEqual(row_kinds(s.g), [BOOK_NEAR, BOOK_FIND, BOOK_HABIT, BOOK_HABIT]);
});

test('a repeat of a range writes nothing, spends nothing and returns 0', () => {
  const s = scene(6);
  note_take(s.g, s.lv, null, s.i);
  const spent = s.g.spent;
  const rows = s.g.book.count;
  const data = s.g.hold.mat[MAT_D];
  assert.equal(note_take(s.g, s.lv, null, s.i), 0);
  assert.deepEqual([s.g.spent, s.g.book.count, s.g.hold.mat[MAT_D]], [spent, rows, data]);
  assert.equal(night_noted_has(s.g.night, ID, NOTED_STILL + RANGE_NEAR), 1);
});

test('the plain sight leaves calm\'s whisker first, then sleep\'s claw, then nothing', () => {
  const s = scene(6);
  const first = note_take(s.g, s.lv, null, s.i);
  assert.equal((first >> NOTE_B_ITEM) & 7, ITEM_WHISKER);
  s.g.night.noted.fill(0);   // a new day: the range may be noted again
  const second = note_take(s.g, s.lv, null, s.i);
  assert.equal((second >> NOTE_B_ITEM) & 7, ITEM_CLAW);
  s.g.night.noted.fill(0);
  const third = note_take(s.g, s.lv, null, s.i);
  assert.equal((third >> NOTE_B_ITEM) & 7, 0);
  assert.equal(night_rec(s.g.night, ID, HAB_SLEEP) & REC_KEPT, REC_KEPT);
  assert.equal(s.g.hold.sample_n, 2);
});

test('a full stack leaves the keepsake in the world and says so: nothing is given and the record is not marked', () => {
  const s = scene(6);
  for (let k = 0; k < STACK; k++) hold_sample_put(s.g.hold, ITEM_WHISKER, 40 + k, 1000 + k);
  const b = note_take(s.g, s.lv, null, s.i);
  assert.equal(bit(b, NOTE_B_NO_ROOM), 1);
  assert.equal((b >> NOTE_B_ITEM) & 7, 0);
  assert.equal(s.g.hold.sample_n, STACK);
  assert.equal(night_rec(s.g.night, ID, HAB_CALM) & REC_KEPT, 0);
  assert.deepEqual(row_kinds(s.g), [BOOK_NEAR]);
});

test('a kind already in the satchel does not stop a new kind: there are 8 slots and 3 kinds', () => {
  const s = scene(6);
  assert.ok(SATCHEL > 3);
  hold_sample_put(s.g.hold, ITEM_TUFT, 40, 1);
  assert.equal((note_take(s.g, s.lv, null, s.i) >> NOTE_B_ITEM) & 7, ITEM_WHISKER);
});

test('a sleeper at dusk: mid gives her coat and no keepsake; near, the claw and the day\'s sleeper bit', () => {
  const mid = scene(9, 1560, 1);
  const m = note_take(mid.g, mid.lv, null, mid.i);
  assert.equal((m >> NOTE_B_GIVES) & 7, GOT_COAT);
  assert.equal(night_noted_has(mid.g.night, ID, NOTED_SLEEPER + RANGE_MID), 1);
  assert.equal(night_rec(mid.g.night, ID, HAB_SLEEP), GOT_COAT | REC_NOTED);
  const near = scene(6, 1560, 1);
  const n = note_take(near.g, near.lv, null, near.i);
  assert.equal((n >> NOTE_B_ITEM) & 7, ITEM_CLAW);
  assert.equal(night_rec(near.g.night, ID, HAB_SLEEP) & REC_KEPT, REC_KEPT);
});

test('a sleeper by night gives no coat; far gives nothing and is not a sleeper note of the plain sight', () => {
  const s = scene(9, 1740, 1);
  const b = note_take(s.g, s.lv, null, s.i);
  assert.equal((b >> NOTE_B_GIVES) & 7, 0);
  assert.equal(night_rec(s.g.night, ID, HAB_SLEEP), REC_NOTED);
  assert.equal(night_rec(s.g.night, ID, HAB_NONE), 0);
});

test('a stirred sleeper\'s near note leaves no keepsake and does not use up the range', () => {
  const s = scene(6, 1740, 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  const b = note_take(s.g, s.lv, null, s.i);
  assert.equal(bit(b, NOTE_B_STIRRED), 1);
  assert.equal((b >> NOTE_B_ITEM) & 7, 0);
  assert.equal(s.g.hold.sample_n, 0);
  assert.equal(night_noted_has(s.g.night, ID, NOTED_SLEEPER + RANGE_NEAR), 0);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);   // and she may be noted again from near
});

test('a note during a habit\'s play marks the play\'s range and repeats are per play', () => {
  const s = scene(6, 1560, 1);
  game_cr_hab_start(s.g, s.i, HAB_SLEEP, 0, 2);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(note_take(s.g, s.lv, null, s.i), 0);
  game_set_pos(s.g, 15, 5);   // another range of the same play is a new note
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(s.g.night.noted[ID] >> (NOTED_SLEEPER + RANGE_FAR) & 1, 1);
});

test('a habit in play is noted at a range a plain sight noted today: a habit\'s squares are its own', () => {
  const s = scene(6);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);   // a plain sight from near: today's bit of it is set
  assert.equal(night_noted_has(s.g.night, ID, NOTED_STILL + RANGE_NEAR), 1);
  game_cr_hab_start(s.g, s.i, HAB_CALM, 0, 2);
  assert.equal(note_pending(s.g, s.i), 1);
  const b = note_take(s.g, s.lv, null, s.i);   // the habit's note at the same range
  assert.equal(bit(b, NOTE_B_MADE), 1);
  assert.equal((b >> NOTE_B_GIVES) & 7, GOT_FACE);
  assert.equal(night_rec(s.g.night, ID, HAB_CALM) & GOT_FACE, GOT_FACE);
  assert.equal(note_take(s.g, s.lv, null, s.i), 0);   // once a range a play
  assert.equal(note_pending(s.g, s.i), 0);
});

test('the walk keeps the habit it noted (its row), once; a plain sight is no habit and notes none', () => {
  const sight = scene(6);
  note_take(sight.g, sight.lv, null, sight.i);
  assert.equal(sight.g.trip.habits, 0, 'a plain sight names no habit');
  game_cr_hab_start(sight.g, sight.i, HAB_CALM, 0, 2);
  note_take(sight.g, sight.lv, null, sight.i);
  assert.equal(sight.g.trip.habits, 1 << HAB_CALM);
  const sleeper = scene(6, 1560, 1);
  note_take(sleeper.g, sleeper.lv, null, sleeper.i);
  assert.equal(sleeper.g.trip.habits, 1 << HAB_SLEEP, 'a Loika asleep is the sleep row');
});
