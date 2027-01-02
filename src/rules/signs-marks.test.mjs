// Unit test of the first-time lines of the map's marks (rules/signs-marks.mjs): a mark is named once ever, with its Probe tile.
// Run: node --test src/rules/signs-marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { notes_begin, notes_end } from './notes.mjs';
import { signs_marks, landmark_pay, landmark_count } from './signs-marks.mjs';
import {
  game_new, game_msg_clear, game_set_cell, game_set_pos, game_cell_lift, game_trod_put, game_set_facing, game_set_entered, game_set_phase,
} from '../state/game.mjs';
import { stones_new } from '../state/stones.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { write_rows, load_rows } from '../state/restore-place.mjs';
import { save_new } from '../store/save/record.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import { trip_walk_clear } from '../state/bay.mjs';
import { PART_FROM, PART_NIGHT } from '../data/day.mjs';
import { status_new } from './status.mjs';
import { camp_can_rest, keep_rest_left } from './keep.mjs';
import { idle_check } from './idle.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { CHECK_STILL, CHECK_WAY_BACK } from '../data/codes.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { LM_CELL, LM_TILE, land_make } from '../render/map-fixture.test.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { once_has } from '../state/once.mjs';
import { her_seen_put } from '../state/her.mjs';
import { MSG_SIGN_SEEN, MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_COUNT, MSG_LANDMARK_PAID, MSG_LANDMARK_WAITS } from '../data/codes.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_SEEN, TILE_LANDMARK } from '../data/probe-tiles.mjs';
import { MSG_TEXT, MSG_COMPOSE } from '../ui/line-table.mjs';

const world = { map: land_make() };

// What the first-time lines say after an action: the kinds of the notes shown, in the order of the press.
function said_after(game) {
  game_msg_clear(game);
  notes_begin(game);
  signs_marks(game, world, game_note_say);
  notes_end(game);
  return game.msg_kind;
}

test('a mark of the map is named once, the first time it is in his own place: its line, its tile, and no note after', () => {
  const g = game_new();
  g.dock.mibi_n = 1;   // a pod is home: the first walk is over
  assert.equal(MSG_TEXT[MSG_SIGN_SEEN], 'Last seen · she stood here when you last saw her. Faded: an earlier day.');
  assert.equal(MSG_TEXT[MSG_SIGN_LANDMARK], 'A landmark · a named place. Hold Call to read its name.');
  game_set_cell(g, 20, -1);
  assert.equal(said_after(g), 0, 'nothing is drawn in his place');
  her_seen_put(g.her, 3, 20, g.days, 6 * 256 + 5);
  assert.equal(said_after(g), MSG_SIGN_SEEN);
  assert.equal(once_has(g.once, once_met(TILE_SEEN)), 1);
  assert.equal(said_after(g), 0, 'said once ever: a met mark makes no note');
});

test('a mark in another place is not said: only what is drawn in front of him', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  her_seen_put(g.her, 3, 21, g.days, 6 * 256 + 5);
  game_set_cell(g, 20, -1);
  assert.equal(said_after(g), 0, 'she was last seen in another place');
  game_set_cell(g, -1, -1);
  assert.equal(said_after(g), 0, 'no place');
});

test('a landmark is said where it is drawn: not found says the told line, found only where holding Call names it', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, LM_CELL, -1);
  game_set_pos(g, LM_TILE[0], LM_TILE[1]);
  assert.equal(said_after(g), MSG_SIGN_LANDMARK_Q, 'told of, not found');
  game_cell_lift(g, LM_CELL, LM_TILE[0], LM_TILE[1]);
  game_set_pos(g, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(said_after(g), 0, 'found, three tiles off: Call names nothing there');
  assert.equal(once_has(g.once, once_met(TILE_LANDMARK)), 0);
  game_set_pos(g, LM_TILE[0] + 2, LM_TILE[1]);
  assert.equal(said_after(g), MSG_SIGN_LANDMARK, 'two tiles off: Call reads its name');
  assert.equal(once_has(g.once, once_met(TILE_LANDMARK)), 1);
});

test('the other place has the landmark: nothing is said from here', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, LM_CELL + 1, -1);
  game_cell_lift(g, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(said_after(g), 0);
});

test('the dots of his way have no line at all: walking the first steps says nothing', () => {
  const g = game_new();
  g.dock.mibi_n = 1;
  game_set_cell(g, 20, -1);
  game_trod_put(g, 20, 3, 3);
  assert.equal(said_after(g), 0);
  assert.equal(MSG_COUNT, 136);
});

// A landmark found pays 3 Data once, the Probe counts them, and a found one is a camp for the night.
function field_on(days) {
  const game = game_new();
  game.days = days;
  game.world = { slot: 0, stones: stones_new(), map: world.map };
  game_set_phase(game, PHASE_PLACE);
  game_set_entered(game, LM_CELL - 1);
  game_set_cell(game, LM_CELL);
  return game;
}

test('a landmark found pays 3 Data once, with its name, and never again', () => {
  const game = field_on(1);
  assert.equal(landmark_pay(game, 2, game_note_say), 0, 'not found: nothing');
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(landmark_pay(game, 2, game_note_say), 1);
  assert.equal(game.hold.mat[MAT_D], 3);
  assert.deepEqual([game.note_kind[0], game.note_a[0], game.note_b[0]], [MSG_LANDMARK_PAID, 1, LM_CELL]);
  assert.equal(landmark_pay(game, 2, game_note_say), 0, 'paid once');
  assert.equal(game.hold.mat[MAT_D], 3);
  assert.deepEqual(Array.from(game.trip.lm), [LM_CELL + 1, 0, 0, 0], 'the walk keeps the landmark it found, once');
  const st = { ...status_new(), msg_kind: MSG_LANDMARK_PAID, msg_a: 1, msg_b: LM_CELL, lm_name: 'Test Stone' };
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID](st), 'Test Stone · found · +3 Data');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID]({ ...st, lm_name: '' }), 'A landmark · found · +3 Data');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_PAID]({ ...st, msg_a: 3 }), '3 landmarks found · +9 Data');
});

test('an old save pays what it found: the paid bits are 0, so one pay, and a second load pays none', () => {
  const game = field_on(1);
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(game.place[LM_CELL].paid, 0, 'a save of an older format has no paid bit');
  assert.equal(landmark_pay(game, 0, null), 1);
  assert.equal([game.msg_kind, game.msg_a, game.msg_b].join(), [MSG_LANDMARK_PAID, 1, LM_CELL].join(), 'the load says it as the box line');
  const rec = save_new();
  assert.equal(game.place[LM_CELL].entered, 0, 'seen from next door: the place is not entered');
  write_rows(rec, game);
  assert.equal(rec.pl_paid[LM_CELL], 1);
  const back = field_on(1);
  load_rows(rec, back);
  assert.equal(back.place[LM_CELL].paid, 1, 'the bit comes back for a place not entered');
  assert.equal(landmark_pay(back, 0, null), 0);
  assert.equal(back.hold.mat[MAT_D], 0);
});

test('full Data pays nothing, says once that the landmark waits, and pays with its own line when there is room', () => {
  const game = field_on(1);
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  hold_set_mat(game.hold, MAT_D, CAP - 2);
  assert.equal(landmark_pay(game, 2, game_note_say), 1, 'told');
  assert.deepEqual([game.note_kind[0], game.note_a[0], game.note_b[0]], [MSG_LANDMARK_WAITS, 1, LM_CELL]);
  assert.equal(game.place[LM_CELL].paid, 2);
  assert.equal(game.hold.mat[MAT_D], CAP - 2, 'nothing paid');
  assert.equal(landmark_pay(game, 0, null), 0, 'not told again');
  const st = { ...status_new(), msg_kind: MSG_LANDMARK_WAITS, msg_a: 1, msg_b: LM_CELL, lm_name: 'Test Stone' };
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_WAITS](st), 'Test Stone · found\n3 Data when there is room');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_WAITS]({ ...st, lm_name: '' }), 'A landmark · found\n3 Data when there is room');
  assert.equal(MSG_COMPOSE[MSG_LANDMARK_WAITS]({ ...st, msg_a: 3 }), '3 landmarks found\n9 Data when there is room');
  const rec = save_new();
  write_rows(rec, game);
  const back = field_on(1);
  load_rows(rec, back);
  assert.equal(back.place[LM_CELL].paid, 2, 'the told bit holds over a save and a load');
  hold_set_mat(back.hold, MAT_D, CAP - 2);
  assert.equal(landmark_pay(back, 0, null), 0, 'a load says nothing a second time');
  assert.deepEqual(Array.from(game.trip.lm), [LM_CELL + 1, 0, 0, 0], 'found when first told of: on this walk');
  trip_walk_clear(game.trip);
  hold_set_mat(game.hold, MAT_D, CAP - 3);
  assert.equal(landmark_pay(game, 2, game_note_say), 1);
  assert.deepEqual(Array.from(game.trip.lm), [0, 0, 0, 0], 'paid on a later walk: not that walk\'s find');
  assert.equal(game.hold.mat[MAT_D], CAP);
  assert.equal(game.place[LM_CELL].paid, 1);
  assert.equal(game.note_kind[1], MSG_LANDMARK_PAID, 'then it pays with the +3 Data line');
});

test('the night rests at a found landmark within two tiles; by day, away or before it is found nothing changes', () => {
  const game = field_on(1);
  game.spent = PART_FROM[PART_NIGHT];
  game_set_pos(game, LM_TILE[0], LM_TILE[1]);
  assert.equal(camp_can_rest(game), 0, 'not found');
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  assert.equal(camp_can_rest(game), 1, 'on it');
  game_set_pos(game, LM_TILE[0] + 2, LM_TILE[1] - 2);
  assert.equal(camp_can_rest(game), 1, 'two tiles off');
  game_set_pos(game, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(camp_can_rest(game), 0, 'three tiles off');
  game_set_pos(game, LM_TILE[0], LM_TILE[1]);
  game.spent = PART_FROM[PART_NIGHT] - 1;
  assert.equal(camp_can_rest(game), 0, 'by day');
  game.spent = PART_FROM[PART_NIGHT];
  assert.equal(keep_rest_left(game), 1800 - game.spent, 'one press to dawn');
});

test('at night by a found landmark the check button offers the rest whichever way he faces; by day it still names the way back', () => {
  const game = field_on(1);
  game.start_cell = LM_CELL + 1;   // set out from another place: the flag is the way back
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  game_set_pos(game, LM_TILE[0] + 1, LM_TILE[1]);
  const lv = level_make(place_hand(40, 40), Uint8Array.from([0, 1]));
  game_set_facing(game, DIR_UP);   // not toward the way back (east)
  game.spent = PART_FROM[PART_NIGHT] - 1;
  assert.equal(idle_check(game, game.world, lv, game.x, game.y - 1), CHECK_WAY_BACK, 'by day: the way back');
  game.spent = PART_FROM[PART_NIGHT];
  assert.equal(idle_check(game, game.world, lv, game.x, game.y - 1), CHECK_STILL, 'at night: the rest');
  game_set_pos(game, LM_TILE[0] + 3, LM_TILE[1]);
  assert.equal(idle_check(game, game.world, lv, game.x, game.y - 1), CHECK_WAY_BACK, 'at night, three tiles off: the way back');
});

test('the count of landmarks found and of all the land has', () => {
  const game = field_on(1);
  const out = {};
  landmark_count(game, out);
  assert.deepEqual([out.lm_found, out.lm_total], [0, 1]);
  game_cell_lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  landmark_count(game, out);
  assert.deepEqual([out.lm_found, out.lm_total], [1, 1]);
});
