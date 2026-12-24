// Unit tests of the Tuikis's glow (rules/glow.mjs): once a day a named one stops and lifts her tail, in a fog bank where she stands,
// else at dusk at her burrow; not in rain, not while she is settled; noted at the three ranges (her gold fleck from near, once); the
// watch view stays shut for her. Then her dig (rules/glow.mjs dig_start, rules/sites-rupar.mjs dig_spots_make, render/tuikis-dig.mjs):
// the gap and its rocks, the day's one dig, its words and notes, the five shows' clock.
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
import { dig_spots_make } from './sites-rupar.mjs';
import { stones_site } from './sites.mjs';
import { PLACE_STONES } from '../data/round.mjs';
import { level_dgap_of } from '../state/level-dgap.mjs';
import { RT_MIDDAY, SITE_OUTCROP } from '../data/creatures.mjs';
import { PART_AFTERNOON, PART_MORNING } from '../data/day.mjs';
import { HAB_DIG, ROW_DIG, HAB_NOUN, item_noun, DIG_DAY_BIT } from '../data/habit.mjs';
import { ITEM_CLAW, ITEM_SCALE, GROUND_ROCK } from '../data/hold.mjs';
import { DIG_SHOW_MS } from '../data/dig-spot.mjs';
import { HINT_STONES } from '../data/diet.mjs';
import { level_walks } from '../state/level.mjs';
import { habit_note_line } from '../ui/habit-lines.mjs';
import { tdig_show, tdig_eat, tdig_head, tdig_grit } from '../render/tuikis-dig.mjs';
import { fx_new } from '../render/fx.mjs';
import { WORD_NOTE_SAMPLE } from '../data/habit-words.mjs';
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

const DIGGER = 41;   // the tests of her dig (rules/sites-rupar.mjs dig_spots_make, rules/glow.mjs dig_start) follow
const STONES_X = 8;
const STONES_Y = 4;

// A 24 x 11 place of rock ground with an outcrop at (8, 4) and a named Tuikis (id 41) one tile from it, whose stones are those; `named` 0
// leaves her without a name, `ground` the place's.
function dig_scene(named = 1, ground = GROUND_ROCK) {
  const s = scene_of(place_hand(24, 11));
  s.lv.ground = ground;
  const sites = s.lv.cw.sites;
  sites.count = 1;
  sites.kind[0] = SITE_OUTCROP;
  sites.x[0] = STONES_X;
  sites.y[0] = STONES_Y;
  s.g.roster.count = 1;
  s.g.roster.id[0] = DIGGER;
  if (named === 1) night_met_add(s.g.night, DIGGER, TUIKIS_NAME);
  const i = wild(s, { id: DIGGER, sp: SP_TUIKIS, x: STONES_X + 1, y: STONES_Y });
  game_notes_reset(s.g);
  return { ...s, i };
}

// Midday, and her stones are where she stands (her place of the part, as rules/creatures.mjs would have set it).
function at_midday(s, part = PART_MIDDAY) {
  s.g.spent = PART_FROM[part] + 5;
  s.pl.cr_go_part[s.i] = RT_MIDDAY;
  s.pl.cr_go_tile[s.i] = STONES_Y * TILE_KEY + STONES_X + 1;
}

test('her gap: the rocks stand beside her spot from the first, named or not, on rock ground only, and nobody walks through', () => {
  const s = dig_scene();
  dig_spots_make(s.g, s.lv);
  const k = s.i;   // her place in the creature list
  assert.equal(s.lv.dgap_n, 1);
  assert.equal(s.lv.dgap_who[0], k);
  const x = s.lv.dgap_x[k], y = s.lv.dgap_y[k], face = s.lv.dgap_face[k];
  assert.ok(Math.abs(x - STONES_X) <= 3 && Math.abs(y - STONES_Y) <= 3, 'her spot is by her stones');
  assert.ok(face === 1 || face === -1);
  assert.equal(level_walks(s.lv, y * 24 + x), 1, 'her spot walks');
  assert.equal(level_walks(s.lv, y * 24 + x + face), 0, 'the rocks\' tile does not');
    const again = dig_scene();
  dig_spots_make(again.g, again.lv);
  const same = [again.lv.dgap_x[k], again.lv.dgap_y[k], again.lv.dgap_face[k]];
  assert.deepEqual(same, [x, y, face], 'drawn from the seed, her id and the place: the same each time');
  const meadow = dig_scene(1, 0);
  dig_spots_make(meadow.g, meadow.lv);
  assert.equal(meadow.lv.dgap_n, 0, 'on a meadow she keeps no gap');
  const unnamed = dig_scene(0);
  dig_spots_make(unnamed.g, unnamed.lv);
  assert.equal(unnamed.lv.dgap_n, 1, 'an unnamed one has her rocks too: she is named at first sight, after the turn');
});

test('no gap where the tile she would face is a bush or the place has a one-tile way through it', () => {
  const s = dig_scene();
  dig_spots_make(s.g, s.lv);
  const x = s.lv.dgap_x[s.i], y = s.lv.dgap_y[s.i];
  for (const face of [1, -1]) {   // wall off the row above and below both sides: a passage, so no gap
    for (const dy of [-1, 1]) s.lv.line[(y + dy) * 24 + x + face] = 1;
  }
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 0, 'the rocks would shut a one-tile way');
});

test('her gap: the named ones come first, so a named fifth Tuikis of the list keeps hers (GAP_MAX is four)', () => {
  const s = scene_of(place_hand(60, 11));
  s.lv.ground = GROUND_ROCK;
  const sites = s.lv.cw.sites;
  sites.count = 5;
  for (let at = 0; at < 5; at++) { sites.kind[at] = SITE_OUTCROP; sites.x[at] = 6 + 11 * at; sites.y[at] = STONES_Y; }
  const ids = [];   // five ids whose own draws pick five different stones
  const taken = new Set();
  for (let id = 41; ids.length < 5; id++) {
    const at = stones_site(s.lv, id, PLACE_STONES, 0);
    if (!taken.has(at)) { taken.add(at); ids.push(id); }
  }
  s.g.roster.count = ids.length;
  ids.forEach((id, at) => {
    s.g.roster.id[at] = id;
    wild(s, { id, sp: SP_TUIKIS, x: sites.x[stones_site(s.lv, id, PLACE_STONES, 0)] + 1, y: STONES_Y });
  });
  dig_spots_make(s.g, s.lv);
  assert.ok(s.lv.dgap_n <= 4, 'four at most');
  assert.equal(level_dgap_of(s.lv, 4), -1, 'unnamed, the fifth has no gap');
  night_met_add(s.g.night, ids[4], TUIKIS_NAME);
  dig_spots_make(s.g, s.lv);
  assert.ok(level_dgap_of(s.lv, 4) >= 0, 'named, the fifth has one');
  assert.ok(s.lv.dgap_n <= 4, 'still four at most');
});

test('her rocks never stand on a tile an animal, his partner or he stands on: the other side, else no gap until it is free', () => {
  const s = dig_scene();
  dig_spots_make(s.g, s.lv);
  const x = s.lv.dgap_x[s.i], y = s.lv.dgap_y[s.i], face = s.lv.dgap_face[s.i];
  wild(s, { id: 42, sp: SP_TUIKIS, x: x + face, y });
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 0, 'one side holds an animal, she herself stands on the other');
  s.pl.cr_x[s.i] = x + 3 * -face;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_face[0], -face, 'the rocks go to the free side');
  s.g.partner = 0;
  game_set_phase(s.g, PHASE_PLACE);
  s.pl.pt_x = x - face;
  s.pl.pt_y = y;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 0, 'neither side is free');
  s.g.partner = -1;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_face[0], -face, 'no partner now: her old tile refuses nothing');
  s.pl.pt_x = -1;
  s.g.x = x - face;
  s.g.y = y;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 0, 'he stands on the second side');
  s.g.x = 0;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_face[0], -face, 'free again: she has her gap');
});

test('her rocks keep their side while she holds the spot: the animal that was on the first side walks off, the rocks stay', () => {
  const s = dig_scene();
  dig_spots_make(s.g, s.lv);
  const x = s.lv.dgap_x[s.i], y = s.lv.dgap_y[s.i], face = s.lv.dgap_face[s.i];
  const other = wild(s, { id: 42, sp: SP_TUIKIS, x: x + face, y });
  s.pl.cr_x[s.i] = x + 3 * -face;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_face[0], -face, 'the animal stands on her first side: the rocks go to the other');
  s.pl.cr_x[other] = x + 3 * face;
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_face[0], -face, 'the animal left: the rocks stay on the side they have');
});

test('naming a Tuikis moves nobody\'s rocks where four or fewer share a place: two with the same stones keep the first one\'s gap', () => {
  const s = dig_scene();
  s.g.roster.count = 2;
  s.g.roster.id[1] = 42;
  const other = wild(s, { id: 42, sp: SP_TUIKIS, x: STONES_X + 3, y: STONES_Y });
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_who[0], s.i, 'the first of the list holds the pair of stones');
  const x = s.lv.dgap_x[0], y = s.lv.dgap_y[0], face = s.lv.dgap_face[0];
  night_met_add(s.g.night, 42, TUIKIS_NAME);
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 1);
  assert.deepEqual([s.lv.dgap_who[0], s.lv.dgap_x[0], s.lv.dgap_y[0], s.lv.dgap_face[0]], [s.i, x, y, face], 'the same gap after the naming');
  assert.notEqual(other, s.i);
});

test('no gap where its rocks would cut off a pocket of tiles that could be walked to before', () => {
  const s = dig_scene();
  dig_spots_make(s.g, s.lv);
  const x = s.lv.dgap_x[s.i], y = s.lv.dgap_y[s.i];
  for (const face of [1, -1]) {   // a one-tile pocket past the rocks' tile on each side: ground, walled on its other three sides
    const px = x + 2 * face;
    s.lv.line[(y - 1) * 24 + px] = 1;
    s.lv.line[(y + 1) * 24 + px] = 1;
    s.lv.line[y * 24 + px + face] = 1;
  }
  dig_spots_make(s.g, s.lv);
  assert.equal(s.lv.dgap_n, 0, 'the rocks would close the pocket off');
});

test('at midday at her stones she steps onto her spot, tells, plays four beats with the rocks standing, and is done for the day', () => {
  const s = dig_scene();
  at_midday(s);
  assert.equal(until_habit(s, 5), HAB_DIG);
  const k = s.i;
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], [s.lv.dgap_x[k], s.lv.dgap_y[k]], 'she stands on her spot');
  assert.equal(s.pl.cr_face[s.i], s.lv.dgap_face[k], 'she faces her rocks');
  assert.equal(night_sleep_of(s.g.night, DIGGER), DIG_DAY_BIT);
  tick(s, 3);
  assert.deepEqual([s.pl.cr_x[s.i], s.pl.cr_y[s.i]], [s.lv.dgap_x[k], s.lv.dgap_y[k]], 'she keeps still');
  while (s.pl.cr_hab[s.i] !== HAB_NONE && s.pl.cr_hab_n[s.i] - s.pl.cr_hab_tell[s.i] < BEATS) tick(s);
  tick(s, 3);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'the habit has played');
  assert.equal(s.lv.dgap_n, 1, 'the rocks stay after she leaves');
  tick(s, 30);
  assert.equal(s.pl.cr_hab[s.i], HAB_NONE, 'once a day');
  night_sleep_clear(s.g.night);
  s.pl.cr_calm[s.i] = 0;   // a new day: his waiting beside her has worn off
  at_midday(s);   // the next midday: she goes to her stones again
  assert.equal(until_habit(s, 5), HAB_DIG, 'the next day has its own');
});

test('the afternoon too; not in the morning, at dusk, in rain, unnamed, off her stones, on a meadow, or while she settles', () => {
  const afternoon = dig_scene();
  at_midday(afternoon, PART_AFTERNOON);
  assert.equal(until_habit(afternoon, 5), HAB_DIG);
  for (const part of [PART_MORNING, PART_DUSK]) {
    const other = dig_scene();
    at_midday(other, part);
    assert.notEqual(until_habit(other, 6), HAB_DIG, 'part ' + part);
  }
  const rain = dig_scene();
  at_midday(rain);
  weather_band_set(rain.g.weather, (rain.g.cell % 16) - 1, 1, 0);
  assert.equal(until_habit(rain, 6), HAB_NONE, 'rain: none');
  const unnamed = dig_scene(0);
  at_midday(unnamed);
  assert.equal(until_habit(unnamed, 6), HAB_NONE);
  const away = dig_scene();
  at_midday(away);
  away.pl.cr_go_tile[away.i] = 9 * TILE_KEY + 20;
  assert.equal(until_habit(away, 4), HAB_NONE, 'not at her stones');
  const meadow = dig_scene(1, 0);
  at_midday(meadow);
  assert.equal(until_habit(meadow, 6), HAB_NONE, 'on a meadow she does not dig');
  const settled = dig_scene();
  at_midday(settled);
  settled.pl.cr_calm[settled.i] = 5;
  assert.equal(until_habit(settled, 1), HAB_NONE, 'settled: it waits');
  assert.equal(night_sleep_of(settled.g.night, DIGGER) & DIG_DAY_BIT, 0);
});

test('her glow and her dig are two bits of her day', () => {
  const s = dig_scene();
  s.g.spent = PART_FROM[PART_MIDDAY] + 5;
  s.pl.cr_go_part[s.i] = RT_MIDDAY;
  s.pl.cr_go_tile[s.i] = STONES_Y * TILE_KEY + STONES_X + 1;
  until_habit(s, 5);
  assert.equal(night_sleep_of(s.g.night, DIGGER) & GLOW_DAY_BIT, 0);
  assert.equal(night_sleep_of(s.g.night, DIGGER) & DIG_DAY_BIT, DIG_DAY_BIT);
});

test('her words: the tell by name, the four beats, her habit by its name, her keepsake is the shed scale', () => {
  const names = new Uint16Array(64);
  names[DIGGER] = TUIKIS_NAME;
  const row = habit_row(SP_TUIKIS, HAB_DIG);
  assert.equal(row, ROW_DIG);
  const named = habit_tell_line({ msg_a: 7 | ((DIGGER + 1) << 3), msg_b: row, names, tell_away: 0 });
  assert.ok(named.endsWith(' noses at a gap between two stones · digging in among the stones · keep still to note it'), named);
  const plain = habit_tell_line({ msg_a: 0, msg_b: row, names, tell_away: 0 });
  assert.equal(plain, 'she noses at a gap between two stones · digging in among the stones · learned');
  const beats = [0, 1, 2, 3].map((k) => habit_beat_line({ msg_a: k, msg_b: row }));
  assert.deepEqual(beats, ['she scrapes at the grit', 'the grit flies behind her', 'her head and shoulders go in', 'only her tail shows']);
  assert.equal(HAB_SAMPLE[row], ITEM_CLAW);
  assert.equal(HAB_NOUN[row], ITEM_SCALE);
  assert.equal(item_noun(SP_TUIKIS, ITEM_CLAW), ITEM_SCALE);
  assert.equal(item_noun(0, ITEM_CLAW), ITEM_CLAW, 'a Loika\'s claw is still a claw');
  assert.equal(WORD_NOTE_SAMPLE[ITEM_SCALE], ' · a shed scale for the Station');
  assert.equal(HINT_STONES, 20);
});

test('a note at each range: far by day says among the stones, mid her coat, near her face and her shed scale once', () => {
  const s = dig_scene();
  at_midday(s);
  until_habit(s, 5);
  const x = s.pl.cr_x[s.i], y = s.pl.cr_y[s.i];
  game_set_pos(s.g, x + 8 > 23 ? x - 8 : x + 8, y);   // far
  assert.notEqual(note_take(s.g, s.lv, null, s.i), 0);
  assert.equal(night_rec(s.g.night, DIGGER, HAB_DIG) & (GOT_COAT | GOT_FACE | GOT_PLACE), GOT_PLACE);
  game_set_pos(s.g, x - 4, y);   // mid
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, DIGGER, HAB_DIG) & GOT_COAT, GOT_COAT);
  game_set_pos(s.g, x - 2, y);   // near
  note_take(s.g, s.lv, null, s.i);
  assert.equal(night_rec(s.g.night, DIGGER, HAB_DIG) & (GOT_FACE | REC_KEPT), GOT_FACE | REC_KEPT);
  assert.equal(s.g.hold.sample_n, 1);
  assert.equal(s.g.hold.sample_item[0], ITEM_CLAW);
  const line = habit_note_line({ msg_a: DIGGER, msg_b: 0, names: Object.assign(new Uint16Array(64), { [DIGGER]: TUIKIS_NAME }) });
  assert.equal(typeof line, 'string');
});

test('the dig\'s five shows: each at least its time, never ahead of the rules, the last held longest, none once she is startled', () => {
  const fx = fx_new();
  const s = dig_scene();
  const pl = s.pl, i = s.i;
  pl.cr_hab[i] = HAB_DIG;
  pl.cr_hab_tell[i] = 2;
  pl.cr_hab_n[i] = 0;
  const show = (now) => tdig_show(fx, pl, i, { slot: 0, motion: 1 }, now);
  assert.equal(show(0), 0, 'her tell: her idle');
  pl.cr_hab_n[i] = 5;   // the rules are at the third beat already
  assert.equal(show(100), 0, 'but the first show lasts its time');
  assert.equal(show(DIG_SHOW_MS[0] + 1), 1);
  assert.equal(show(DIG_SHOW_MS[0] + 2), 1, 'asked again in the same frame it is the same show');
  assert.equal(tdig_eat(1), 1);
  assert.equal(tdig_eat(2), 2);
  assert.equal(tdig_grit(1), 0);
  assert.equal(tdig_grit(3), 2);
  let now = DIG_SHOW_MS[0] + 1;
  now += DIG_SHOW_MS[1];
  assert.equal(show(now), 2, 'each show has its own time from when it was drawn, a late frame skips none');
  now += 100000;
  assert.equal(show(now), 3, 'her head in');
  assert.equal(tdig_head(3), 1);
  assert.equal(tdig_head(2), 0);
  pl.cr_hab[i] = HAB_NONE;   // the rules have ended it
  now += DIG_SHOW_MS[3];
  assert.equal(show(now), 4);
  assert.equal(show(now + DIG_SHOW_MS[4] - 10), 4, 'the last show holds');
  assert.equal(show(now + DIG_SHOW_MS[4] + 10), -1, 'and then she is her plain self');
  assert.equal(tdig_show(fx, pl, i, { slot: 0, motion: 0 }, 0), -1, 'with less motion there is no wait');
  pl.cr_hab[i] = HAB_DIG;
  pl.cr_hab_n[i] = 3;
  show(10000);
  show(10000 + DIG_SHOW_MS[0]);
  pl.cr_hab[i] = HAB_NONE;
  pl.cr_st[i] = 3;   // flee
  assert.equal(show(10000 + DIG_SHOW_MS[0] + 5), -1, 'startled: it ends at once');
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
