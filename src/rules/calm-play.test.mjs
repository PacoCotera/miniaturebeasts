// Unit tests of the calm habit's own play (rules/habit.mjs with rules/calm.mjs's calm_due, calm_lost and calm_beat): when it is due, its
// tell and four beats with their words, the turn to the wary one and its step closer, how it ends, and its record of the day. Made-up
// open places. Run: node --test src/rules/calm-play.test.mjs
import { EARNED_SETTLED } from '../data/night.mjs';
import { WORD_TELL_KEEP } from '../data/habit-words.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { habit_due, habit_tick } from './habit.mjs';
import { calm_window, calm_world } from './calm.mjs';
import { scene, wild } from './wild-scene.test.mjs';
import { doings_new } from './haunts.mjs';
import { game_here, game_notes_reset, game_light_spend } from '../state/game.mjs';
import { game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go, game_cr_face } from '../state/creature-turn.mjs';
import { game_cr_visit } from '../state/creature-routine.mjs';
import { night_met_add, night_calmed_set } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  TILE_KEY, NO_VISITOR, NO_SITE, SLOT_N, SLOT_BED, RT_MORNING, RT_DUSK, ST_FLEE, ST_ALERT, ST_DIVE, ST_HIDDEN, ST_WATCH, ST_SEEK, ST_HAB,
  ST_IDLE,
} from '../data/creatures.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST } from '../data/codes.mjs';
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, BEATS, DAY_PLAYED, DAY_LOST, GOT_COAT, GOT_FACE, GOT_PLACE,
  PRI_TOLD, PRI_BEAT, PRI_LOST, CALM_ARRIVE, RANGE_MID, RANGE_FAR,
} from '../data/habit.mjs';
import { LOG_NOTE_MAX } from '../data/log.mjs';
import { habit_tell_line, habit_beat_line, habit_card, habit_log_line } from '../ui/habit-lines.mjs';
import { book_note_detail } from './book.mjs';

const ID = 8;
const VISITOR = 50;
const MORNING = 300;

// A named Loika (wary 50, drive 60: a tell of 4) at (5, 8), her routine's target for the morning her own tile, the explorer at (2, 8), and
// a wary creature (id 50) drawn to her `apart` tiles to her right. Returns the scene with her and its places in the list.
function calm_scene(apart = 3) {
  const s = scene(20, 16);
  game_light_spend(s.g, MORNING);
  const her = wild(s, { id: ID, sp: 0, x: 5, y: 8, wary: 50, drive: 60 });
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(s.g, her, slot, slot === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(s.g, her, RT_MORNING, 8 * TILE_KEY + 5);
  night_met_add(s.g.night, ID, 1);
  const visitor = wild(s, { id: VISITOR, sp: 2, x: 5 + apart, y: 8, bold: 40 });
  game_cr_visit(s.g, visitor, her, 1500);
  return { ...s, her, visitor };
}

const notes = (g) => Array.from({ length: g.note_n }, (_, k) => [g.note_kind[k], g.note_a[k], g.note_pri[k]]);
function tick(s) {
  game_notes_reset(s.g);
  return habit_tick(s.g, s.lv, s.her, RT_MORNING, 0);
}

test('it is due when the wary one drawn to her has come within four tiles, free, and she stands at her spot', () => {
  const s = calm_scene(4);
  assert.equal(habit_due(s.g, s.lv, s.her, RT_MORNING, 0), HAB_CALM);
  assert.equal(habit_due(calm_scene(5).g, s.lv, calm_scene(5).her, RT_MORNING, 0), HAB_NONE, 'five tiles off has not come');
  for (const state of [ST_WATCH, ST_SEEK]) {
    const free = calm_scene();
    game_here(free.g).cr_st[free.visitor] = state;
    assert.equal(habit_due(free.g, free.lv, free.her, RT_MORNING, 0), HAB_CALM, 'watching or seeking is free');
  }
  for (const state of [ST_FLEE, ST_ALERT, ST_DIVE, ST_HIDDEN]) {
    const busy = calm_scene();
    game_here(busy.g).cr_st[busy.visitor] = state;
    assert.equal(habit_due(busy.g, busy.lv, busy.her, RT_MORNING, 0), HAB_NONE, 'state ' + state);
  }
});

test('it is not due: the visitor hides or is gone, calm is recorded today, she is two tiles from her spot, or the place is a cave', () => {
  const hiding = calm_scene();
  game_here(hiding.g).cr_hide[hiding.visitor] = 3;
  assert.equal(habit_due(hiding.g, hiding.lv, hiding.her, RT_MORNING, 0), HAB_NONE);
  const none = calm_scene();
  game_here(none.g).cr_visitor[none.her] = NO_VISITOR;
  assert.equal(habit_due(none.g, none.lv, none.her, RT_MORNING, 0), HAB_NONE);
  const played = calm_scene();
  night_calmed_set(played.g.night, ID, DAY_LOST);
  assert.equal(habit_due(played.g, played.lv, played.her, RT_MORNING, 0), HAB_NONE);
  const off = calm_scene();
  game_cr_go(off.g, off.her, RT_MORNING, 8 * TILE_KEY + 7);
  assert.equal(habit_due(off.g, off.lv, off.her, RT_MORNING, 0), HAB_NONE);
  const cave = calm_scene();
  cave.lv.ground = GROUND_CAVE;
  assert.equal(habit_due(cave.g, cave.lv, cave.her, RT_MORNING, 0), HAB_NONE);
});

test('at her bed at dusk the sleep habit comes before the calm one', () => {
  const s = calm_scene();
  game_light_spend(s.g, 1500 - MORNING);
  game_cr_go(s.g, s.her, RT_DUSK, 8 * TILE_KEY + 5);
  assert.equal(habit_due(s.g, s.lv, s.her, RT_DUSK, 0), HAB_SLEEP);
});

test('the tell starts it on the count 0 and says its words with her card; four beats follow, each said in its own words', () => {
  const s = calm_scene();
  assert.equal(tick(s), 1);
  const pl = game_here(s.g);
  assert.deepEqual([pl.cr_hab[s.her], pl.cr_hab_n[s.her], pl.cr_hab_tell[s.her], pl.cr_st[s.her]], [HAB_CALM, 0, 4, ST_HAB]);
  assert.deepEqual(notes(s.g), [[MSG_HAB_TELL, (GOT_COAT | GOT_FACE | GOT_PLACE) | ((ID + 1) << 3), PRI_TOLD]]);
  assert.equal(
    habit_tell_line({ msg_a: GOT_COAT, msg_b: HAB_CALM }),
    'she stops · ears up, her head turns · calming a wary one · ' + WORD_TELL_KEEP,
  );
  assert.equal(habit_card(GOT_COAT, HAB_CALM), 'calming a wary one');
  const said = ['she stops and looks', 'she sits a little lower', 'the wary one\'s startle drops', 'it comes closer'];
  for (let beat = 0; beat < BEATS; beat++) assert.equal(habit_beat_line({ msg_a: beat, msg_b: HAB_CALM }), said[beat]);
});

test('the first beat turns her to the wary one; the last brings it a step closer when it is over a tile off; then it has played', () => {
  const s = calm_scene(3);
  const pl = game_here(s.g);
  game_cr_face(s.g, s.her, -1);
  for (let k = 0; k < 4; k++) assert.equal(tick(s), 1);
  assert.equal(pl.cr_face[s.her], -1, 'the tell turns nothing');
  assert.equal(tick(s), 1);
  assert.deepEqual(notes(s.g), [[MSG_HAB_BEAT, 0 | ((ID + 1) << 3), PRI_BEAT]]);
  assert.equal(pl.cr_face[s.her], 1, 'turned to it, on her right');
  assert.equal(cheb(pl.cr_x[s.visitor], pl.cr_y[s.visitor], 5, 8), 3);
  for (let beat = 1; beat < BEATS - 1; beat++) tick(s);
  assert.equal(tick(s), 1);
  assert.deepEqual(notes(s.g), [[MSG_HAB_BEAT, 3 | ((ID + 1) << 3), PRI_BEAT]]);
  assert.equal(cheb(pl.cr_x[s.visitor], pl.cr_y[s.visitor], 5, 8), 2, 'it came a step closer');
  assert.equal(tick(s), 0, 'the fourth beat is over: her routine has the action');
  const ended = [pl.cr_hab[s.her], pl.cr_st[s.her], s.g.night.calmed[ID], pl.cr_visitor[s.her]];
  assert.deepEqual(ended, [HAB_NONE, ST_IDLE, DAY_PLAYED, NO_VISITOR]);
  assert.equal(s.g.night.earned[ID], EARNED_SETTLED, 'it played: she took to him, kept for good');
  assert.equal(tick(s), 0, 'it plays once a day');
});

test('a visitor that is already beside her does not step; one in her column does not turn her', () => {
  const beside = calm_scene(1);
  for (let k = 0; k < 8; k++) tick(beside);
  assert.equal(game_here(beside.g).cr_x[beside.visitor], 6);
  const column = calm_scene(0);
  game_cr_face(column.g, column.her, -1);
  for (let k = 0; k < 5; k++) tick(column);
  assert.equal(game_here(column.g).cr_face[column.her], -1);
});

test('the wary one startled, hiding or gone while it plays: the record says lost, the line is said, she has no visitor', () => {
  for (const [name, upset] of [
    ['flees', (s) => { game_here(s.g).cr_st[s.visitor] = ST_FLEE; }],
    ['hides', (s) => { game_here(s.g).cr_hide[s.visitor] = 2; }],
    ['is gone', (s) => { game_here(s.g).cr_visitor[s.her] = 999; }],
  ]) {
    const s = calm_scene();
    tick(s);
    tick(s);
    upset(s);
    assert.equal(tick(s), 0, name);
    assert.equal(s.g.night.calmed[ID], DAY_LOST, name);
    assert.equal(s.g.night.earned[ID], 0, name + ': a lost calm earns nothing');
    assert.equal(game_here(s.g).cr_hab[s.her], HAB_NONE, name);
    assert.equal(game_here(s.g).cr_visitor[s.her], NO_VISITOR, name);
    assert.deepEqual(notes(s.g), [[MSG_HAB_LOST, 0, PRI_LOST]], name);
  }
});

test('her ease at 2 loses it as it loses any habit', () => {
  const s = calm_scene();
  tick(s);
  game_here(s.g).cr_ease[s.her] = 2;
  assert.equal(tick(s), 0);
  assert.equal(s.g.night.calmed[ID], DAY_LOST);
});

test('her window over, she is still calming it: the visitor is forgotten when the habit ends, not before', () => {
  const s = calm_scene();
  s.lv.cw.cell = 40;
  s.g.trip.turn = 1;
  const window = { from: 0, to: 0 };
  calm_window(s.lv.cw.seed, ID, 1, doings_of(game_here(s.g), s.her), window);
  game_light_spend(s.g, window.to + CALM_ARRIVE + 1 - s.g.spent);
  game_cr_go(s.g, s.her, RT_MORNING, 8 * TILE_KEY + 5);
  tick(s);
  calm_world(s.g, s.lv);
  assert.equal(game_here(s.g).cr_visitor[s.her], VISITOR, 'she is playing the calm habit');
  game_here(s.g).cr_hab[s.her] = HAB_NONE;
  calm_world(s.g, s.lv);
  assert.equal(game_here(s.g).cr_visitor[s.her], NO_VISITOR, 'with none playing it is forgotten');
});

test('a note of the calm habit in the Log says its name and keeps its bit; the byte still fits the bound', () => {
  const detail = book_note_detail(HAB_CALM, RANGE_MID, 1);
  assert.ok(detail <= LOG_NOTE_MAX);
  assert.ok(habit_log_line('Mallow', detail).includes('calming a wary one'));
  assert.notEqual(book_note_detail(HAB_CALM, RANGE_FAR, 0), book_note_detail(HAB_SLEEP, RANGE_FAR, 0));
});

// Her doings as the place keeps them, for her window.
function doings_of(place, her) {
  const doings = doings_new();
  doings.wary = place.cr_wary[her];
  doings.drive = place.cr_drive[her];
  doings.late = place.cr_late[her];
  return doings;
}
