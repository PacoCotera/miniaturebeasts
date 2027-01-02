// Unit tests of rules/wait.mjs: one wait spends a light and turns the place once; the idle creature in sight takes a routine step toward him
// (away when she is beside him); a wait that made a note does not say nothing is moving; equal notes are kept once.
// Run: node --test src/rules/wait.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { wait_light, REST_QUIET, REST_KEPT_LOUD, REST_EASE_LOST } from './wait.mjs';
import { game_new, game_set_pos, game_here, game_note_add, game_notes_reset, game_light_spend } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_hab_start } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { COST_WAIT, NOTE_PRI_QUIET } from '../data/day.mjs';
import {
  MSG_NOTHING_MOVING, MSG_PRESS_BUMP, MSG_WAIT_WORDS, MSG_HAB_TELL, MSG_MEAL_EATING, MSG_TURN_STORM, MSG_PUSH_FIND, MSG_READ_MARK,
  MSG_SETTLED, MSG_SIGN_WARN, MSG_STRUCK_AGAIN, MSG_HAB_LOST, MSG_HAB_NOTE, MSG_PT_SETTLES,
} from '../data/codes.mjs';
import { KEEP_WARN, KEEP_PLATE, KEEP_TELL, EASE_SAY_STAYED, EASE_SAY_SETTLED } from '../data/ease.mjs';
import { wait_lines } from '../ui/wait-lines.mjs';
import { HAB_SLEEP } from '../data/habit.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;

function scene(px, hide = 0) {
  const g = game_new();
  game_set_pos(g, px, 5);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, hide }));
  return { g, i, lv: level_make(place_hand(20, 16), blocked) };
}
const at = (s) => [game_here(s.g).cr_x[s.i], game_here(s.g).cr_y[s.i]];

test('a wait spends one light and counts one action', () => {
  const s = scene(9);
  wait_light(s.g, s.lv, null);
  assert.equal(s.g.spent, COST_WAIT);
  assert.equal(s.g.acts, 1);
  assert.equal(s.g.turn_acts, 1);
});

test('the idle creature in sight steps to the free tile nearest him when that is more than a tile off', () => {
  const s = scene(9);
  wait_light(s.g, s.lv, null);
  assert.deepEqual(at(s), [6, 5]);
  assert.equal(game_here(s.g).cr_face[s.i], 1);
});

test('beside him she steps to the farthest free tile, the last of equal ones in the order up, down, left, right', () => {
  const s = scene(7);   // the tile between them is one tile from him: she goes the other way
  wait_light(s.g, s.lv, null);
  assert.deepEqual(at(s), [4, 5]);
});

test('a tile with something standing on it is not stepped on', () => {
  const s = scene(9);
  game_cr_add(s.g, cr_spec({ id: ID + 1, x: 6, y: 5 }));
  game_here(s.g).cr_st[1] = 1;   // the other is not idle: only the first one may step
  wait_light(s.g, s.lv, null);
  assert.deepEqual(at(s), [5, 4]);   // (6,5) is taken: the next nearest are (5,4) and (5,6) at 5; the first of them
});

test('her routine step in a wait moves her last sighting with her: the tile she left in sight is not left on the map (internal issue 201)', () => {
  const s = scene(9);
  s.g.her.seen_cell[ID] = s.g.cell;
  s.g.her.seen_tile[ID] = 5 * 256 + 5;          // she was seen standing here
  wait_light(s.g, s.lv, null);                  // and steps to (6,5), after the turn's naming of what is in sight
  assert.deepEqual(at(s), [6, 5]);
  assert.equal(s.g.her.seen_tile[ID], 5 * 256 + 6, 'her last sighting is the tile she stands on now');
});

test('a creature that hides, or plays a habit, takes no routine step', () => {
  const hid = scene(9, 1);
  wait_light(hid.g, hid.lv, null);
  assert.deepEqual(at(hid), [5, 5]);
  const playing = scene(9);
  game_cr_hab_start(playing.g, playing.i, HAB_SLEEP, 0, 2);
  wait_light(playing.g, playing.lv, null);
  assert.deepEqual(at(playing), [5, 5]);
});

test('at night one drawn curled takes no routine step in a wait, and the wait says nothing is moving', () => {
  const s = scene(9);
  game_light_spend(s.g, 1740);
  wait_light(s.g, s.lv, null);
  assert.deepEqual(at(s), [5, 5]);
  assert.equal(s.g.note_kind[s.g.note_n - 1], MSG_NOTHING_MOVING);
});

test('a wait that made no note says nothing is moving, whatever waited from before; one that made a note does not', () => {
  const quiet = scene(9, 1);   // her creature hides: no step to say ("The creature wanders" says it otherwise)
  game_note_add(quiet.g, { kind: MSG_PRESS_BUMP, first: 0, second: 0, pri: NOTE_PRI_QUIET, age: 0 });   // a note from before the wait does not count
  wait_light(quiet.g, quiet.lv, null);
  assert.equal(quiet.g.note_kind[quiet.g.note_n - 1], MSG_NOTHING_MOVING);
  const dusk = scene(9);
  game_light_spend(dusk.g, 1499);   // this wait crosses into dusk, and the day says so
  wait_light(dusk.g, dusk.lv, null);
  for (let k = 0; k < dusk.g.note_n; k++) assert.notEqual(dusk.g.note_kind[k], MSG_NOTHING_MOVING);
});

test('a creature\'s routine step in a wait is said, as the reference says it', () => {
  const s = scene(9);
  wait_light(s.g, s.lv, null);
  const last = s.g.note_n - 1;
  assert.equal(s.g.note_kind[last], MSG_WAIT_WORDS);
  assert.equal(wait_lines({ msg_a: s.g.note_a[last], msg_b: s.g.note_b[last] }), 'The Loika wanders');
});

test('equal notes are kept once at the younger age and every call is counted', () => {
  const g = game_new();
  game_notes_reset(g);
  for (let k = 0; k < 12; k++) game_note_add(g, { kind: MSG_NOTHING_MOVING, first: 0, second: 0, pri: NOTE_PRI_QUIET, age: 2 });
  assert.equal(g.note_n, 1);
  assert.equal(g.note_made, 12);
  game_note_add(g, { kind: MSG_NOTHING_MOVING, first: 0, second: 0, pri: NOTE_PRI_QUIET, age: 1 });
  assert.equal(g.note_n, 1);
  assert.equal(g.note_age[0], 1);
  game_note_add(g, { kind: MSG_NOTHING_MOVING, first: 1, second: 0, pri: NOTE_PRI_QUIET, age: 0 });
  assert.equal(g.note_n, 2);
});

// The lines a held check's rest goes on through (main-rest.mjs): what creatures or the weather do; never what gives or warns.
test('a held rest goes on through creature and weather lines, and stops on a line that gives or warns', () => {
  for (const kind of [MSG_NOTHING_MOVING, MSG_WAIT_WORDS, MSG_HAB_TELL, MSG_MEAL_EATING, MSG_TURN_STORM]) assert.ok(REST_QUIET.has(kind));
  const loud = [MSG_PUSH_FIND, MSG_READ_MARK, MSG_SETTLED, MSG_SIGN_WARN, MSG_STRUCK_AGAIN, MSG_HAB_LOST, MSG_HAB_NOTE, MSG_PT_SETTLES];
  for (const kind of loud) assert.ok(!REST_QUIET.has(kind));
  assert.ok(REST_KEPT_LOUD.has(KEEP_WARN) && REST_KEPT_LOUD.has(KEEP_PLATE) && !REST_KEPT_LOUD.has(KEEP_TELL));
  assert.ok(REST_EASE_LOST.has(EASE_SAY_STAYED) && !REST_EASE_LOST.has(EASE_SAY_SETTLED));
});
