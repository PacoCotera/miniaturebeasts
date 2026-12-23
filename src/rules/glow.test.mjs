// Unit tests of the Tuikis's glow (rules/glow.mjs): once a day a named one stops and lifts her tail, in a fog bank where she stands,
// else at dusk at her burrow; not in rain, not while she is settled; noted at the three ranges (her gold fleck from near, once); the
// watch view stays shut for her.
// Run: node --test src/rules/glow.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { note_take } from './note.mjs';
import { keep_still } from './keep.mjs';
import { scene_of, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { PART_FROM, PART_DUSK, PART_MIDDAY } from '../data/day.mjs';
import { TILE_KEY, RT_DUSK, ST_GLOW } from '../data/creatures.mjs';
import { HAB_NONE, HAB_GLOW, ROW_GLOW, HAB_SAMPLE, GLOW_DAY_BIT, REC_KEPT, GOT_COAT, GOT_FACE, GOT_PLACE, BEATS, habit_row } from '../data/habit.mjs';
import { HINT_BURROW, HINT_FOG } from '../data/diet.mjs';
import { ITEM_TUFT } from '../data/hold.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { night_met_add, night_sleep_of, night_sleep_clear, night_rec } from '../state/night.mjs';
import { game_set_pos, game_notes_reset } from '../state/game.mjs';
import { watch_or_press } from '../main-watch.mjs';
import { watch_is_open } from '../ui/watch.mjs';
import { game_new, game_set_phase, game_set_cell, game_set_facing } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_hab_start } from '../state/creature-routine.mjs';
import { sites_new } from '../state/sites.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { level_make } from '../store/level.mjs';
import { ACT_CONFIRM } from '../data/codes.mjs';
import { MAP_W, MAP_CELLS, PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';

import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { glow_hint } from './glow.mjs';
import { habit_tell_line, habit_beat_line } from '../ui/habit-lines.mjs';
import { glowing_of } from '../render/wild-motion.mjs';

const GLOWER = 41;
const TUIKIS_NAME = (1 << 8) | 1;   // her kind in the high byte of her name's number
const AT_X = 6;
const AT_Y = 3;

function tick(s, times = 1) {
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
  }
}

// A 24 x 11 place with a named Tuikis (id 41) at (6, 3) and him far at the left edge; `named` 0 leaves her without a name.
function glow_scene(named = 1) {
  const s = scene_of(place_hand(24, 11));
  s.g.roster.count = 1;
  s.g.roster.id[0] = GLOWER;
  if (named === 1) night_met_add(s.g.night, GLOWER, TUIKIS_NAME);
  const i = wild(s, { id: GLOWER, sp: SP_TUIKIS, x: AT_X, y: AT_Y });
  game_notes_reset(s.g);
  return { ...s, i };
}

// Dusk, and her burrow is where she stands (her place of the dusk, as rules/creatures.mjs would have set it).
function at_dusk(s) {
  s.g.spent = PART_FROM[PART_DUSK] + 5;
  s.pl.cr_go_part[s.i] = RT_DUSK;
  s.pl.cr_go_tile[s.i] = AT_Y * TILE_KEY + AT_X;
}

// A fog bank over the place he and she are in.
function fog_over(s) {
  weather_bank_set(s.g.weather, { x: (s.g.cell % 16) + 0.5, y: ((s.g.cell / 16) | 0) + 0.5, dx: 0, dy: 0, at: 0 });
}

function until_habit(s, max) {
  for (let k = 0; k < max && s.pl.cr_hab[s.i] === HAB_NONE; k++) tick(s);
  return s.pl.cr_hab[s.i];
}

test('at dusk at her burrow she tells, stands still through four beats, glows for the first three, and is done for the day', () => {
  const s = glow_scene();
  at_dusk(s);
  assert.equal(until_habit(s, 5), HAB_GLOW);
  assert.equal(glow_hint(s.g, s.i), HINT_BURROW);
  assert.equal(glowing_of(s.pl, s.i), 1, 'her tail lights from the tell');
  assert.equal(night_sleep_of(s.g.night, GLOWER), GLOW_DAY_BIT);
  tick(s, 3);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], [AT_X, AT_Y], 'she keeps still');
  while (s.pl.cr_hab[s.i] !== HAB_NONE && s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] < BEATS - 1) tick(s);
  assert.equal(glowing_of(s.pl, s.i), 0, 'the fourth beat lets the light sink');
  tick(s, 3);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  tick(s, 30);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
  night_sleep_clear(s.g.night);
  assert.equal(until_habit(s, 5), HAB_GLOW, 'the next day has its own');
});

test('in a fog bank she does it by day, where she stands', () => {
  const s = glow_scene();
  s.g.spent = PART_FROM[PART_MIDDAY] + 5;
  assert.equal(until_habit(s, 5), HAB_NONE, 'no fog, no dusk: nothing');
  fog_over(s);
  assert.equal(glowing_of(s.pl, s.i), 0, 'standing in fog is no glow: the star shows only while the habit runs');
  assert.equal(until_habit(s, 5), HAB_GLOW);
  assert.equal(glow_hint(s.g, s.i), HINT_FOG);
});

test('not in rain, not unnamed, not away from her burrow at dusk, not while she is settled', () => {
  const rain = glow_scene();
  at_dusk(rain);
  weather_band_set(rain.g.weather, (rain.g.cell % 16) - 1, 1, 0);
  assert.equal(until_habit(rain, 10), HAB_NONE, 'rain at dusk: none');
  const unnamed = glow_scene(0);
  at_dusk(unnamed);
  assert.equal(until_habit(unnamed, 10), HAB_NONE, 'an unnamed one has no habit');
  const away = glow_scene();
  at_dusk(away);
  away.pl.cr_go_tile[away.i] = 9 * TILE_KEY + 20;
  assert.equal(until_habit(away, 3), HAB_NONE, 'not at her burrow');
  const settled = glow_scene();
  at_dusk(settled);
  settled.pl.cr_st[settled.i] = ST_GLOW;
  settled.pl.cr_t[settled.i] = 50;
  assert.equal(until_habit(settled, 1), HAB_NONE, 'she is settled: the habit waits');
  assert.equal(night_sleep_of(settled.g.night, GLOWER), 0, 'the settle took her action and the day\'s glow is not used up');
});

test('her words: the tell by name, the four beats, her habit by its name, her keepsake is the gold fleck', () => {
  const names = new Uint16Array(64);
  names[GLOWER] = TUIKIS_NAME;
  const row = habit_row(SP_TUIKIS, HAB_GLOW);
  assert.equal(row, ROW_GLOW);
  const named = habit_tell_line({ msg_a: 7 | ((GLOWER + 1) << 3), msg_b: row, names, tell_away: 0 });
  assert.ok(named.endsWith(' lifts her tail · the tip warms to gold · lighting her tail tip · keep still to note it'), named);
  const plain = habit_tell_line({ msg_a: 0, msg_b: row, names, tell_away: 0 });
  assert.equal(plain, 'she lifts her tail · the tip warms to gold · lighting her tail tip · learned');
  const beats = [0, 1, 2, 3].map((k) => habit_beat_line({ msg_a: k, msg_b: row }));
  assert.deepEqual(beats, ['she lifts her tail', 'the tip warms to gold', 'the stones around her show', 'the light sinks back']);
  assert.equal(HAB_SAMPLE[row], ITEM_TUFT);
});

test('a note at each range: far at dusk says her burrow, mid her coat, near her face and her gold fleck once', () => {
  const s = glow_scene();
  at_dusk(s);
  until_habit(s, 5);
  game_set_pos(s.g, AT_X + 8, AT_Y);   // far, dusk, clear air: where she goes
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, GLOWER, HAB_GLOW) & (GOT_COAT | GOT_FACE | GOT_PLACE), GOT_PLACE);
  game_set_pos(s.g, AT_X + 4, AT_Y);   // mid
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, GLOWER, HAB_GLOW) & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, AT_X + 1, AT_Y);   // near
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, GLOWER, HAB_GLOW) & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.equal(s.g.hold.sample_item[0], ITEM_TUFT);
});

test('a far note of her glow in a fog bank gives the shape only, not her burrow', () => {
  const s = glow_scene();
  s.g.spent = PART_FROM[PART_MIDDAY] + 5;
  fog_over(s);
  until_habit(s, 5);
  game_set_pos(s.g, AT_X + 8, AT_Y);
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, GLOWER, HAB_GLOW) & (GOT_COAT | GOT_FACE | GOT_PLACE), 0);
});

const WATCHED = 8;

test('✓ on a Tuikis at her glow notes it in the field and opens no watch view', () => {
  const g = game_new();
  game_set_cell(g, 3 * MAP_W + 8, 0);
  game_set_pos(g, 8, 5);
  game_set_facing(g, DIR_RIGHT);
  const i = game_cr_add(g, cr_spec({ id: WATCHED, sp: SP_TUIKIS, x: 10, y: 5 }));
  night_met_add(g.night, WATCHED, (SP_TUIKIS << 8) | 1);
  game_cr_hab_start(g, i, HAB_GLOW, 0, 2);
  game_set_phase(g, PHASE_PLACE);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  watch_or_press(g, { lv: [lv], realm: { land: new Uint8Array(MAP_CELLS) } }, ACT_CONFIRM);
  assert.equal(watch_is_open(), 0);
  assert.notEqual(night_rec(g.night, WATCHED, HAB_GLOW), 0, 'the press noted her glow');
});

test('a beat of her glow in his sight ends a hold, as the Untuva\'s and the Peplos\'s do (data/habit.mjs habit_kind)', () => {
  const s = glow_scene();
  at_dusk(s);
  until_habit(s, 60);
  game_set_pos(s.g, AT_X - 4, AT_Y);
  tick(s, s.pl.cr_hab_tell[s.i]);
  note_take(s.g, s.lv, null, s.i);
  game_notes_reset(s.g);
  const [from, beats] = [s.g.spent, s.g.beats_made];
  keep_still(s.g, s.lv, null, s.i);
  assert.ok(s.g.spent - from <= 3, 'the beat ended the hold: ' + (s.g.spent - from));
  assert.equal(s.g.beats_made, beats + 1, 'one beat was shown');
});
