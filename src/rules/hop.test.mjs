// Unit tests of a Tuliko's hop down a slope (rules/hop.mjs, her habit row ROW_HOP): by day at her edge, the lip of a drop, she stops,
// looks down, hops to the foot, lands and walks on; a taken foot holds her; she is on the lip or on the foot, never between.
// Run: node --test src/rules/hop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { drop_scene, DROP_COLS, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { sites_tuliko_place, sites_tuliko_drop } from './sites-rupar.mjs';
import { HAB_NONE, HAB_HOP, ROW_HOP, habit_row, habit_sample } from '../data/habit.mjs';
import { HOP_DAY_BIT, HOP_LEAN, HOP_AIR, HOP_LAND } from '../data/creature-tuliko.mjs';
import { WORD_TELL, WORD_BEAT, WORD_NAME } from '../data/habit-words.mjs';
import { PLACE_TULIKO_EDGE, FACE_ROWS } from '../data/round.mjs';
import { PART_FROM, PART_MORNING, PART_DUSK } from '../data/day.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { FAM_TREES } from '../data/creatures.mjs';
import { night_met_add, night_sleep_of } from '../state/night.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { game_set_pos } from '../state/game.mjs';

const TULIKO = 19;
const ID = 62;
const FOOT = FACE_ROWS + 1;   // the rows from the lip to the foot
const AT = { x: [0], y: [0] };

// She stands on her edge, the lip of the drop, named, in the morning; he waits far off.
function hop_scene({ rain = 0 } = {}) {
  const s = drop_scene();
  s.lv.cw.prop_n = 1;
  s.lv.cw.prop_fam = Uint8Array.from([FAM_TREES]);
  s.lv.cw.prop_x = Int16Array.from([19]);
  s.lv.cw.prop_y = Int16Array.from([10]);
  s.g.roster.count = 1;
  s.g.roster.id[0] = ID;
  night_met_add(s.g.night, ID, (TULIKO << 8) | 1);
  assert.equal(sites_tuliko_place(s.lv, ID, PLACE_TULIKO_EDGE, AT), 1);
  const edge = [AT.x[0], AT.y[0]];
  const i = wild(s, { id: ID, sp: TULIKO, x: edge[0], y: edge[1] });
  s.g.spent = PART_FROM[PART_MORNING] + 20;
  if (rain) weather_band_set(s.g.weather, (s.g.cell % MAP_W) - 1, 1, 0);
  return { ...s, i, edge };
}

// `times` actions; the rows she stood on after each.
function acts(s, times) {
  const rows = new Set();
  for (let k = 0; k < times; k++) {
    s.g.acts += 1;
    creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
    rows.add(s.pl.cr_y[s.i]);
  }
  return rows;
}

test('by day at her edge she stops, looks down, hops to the foot, lands and walks on: on the lip or the foot, never between', () => {
  const s = hop_scene();
  assert.ok(DROP_COLS.includes(s.edge[0]) && sites_tuliko_drop(s.lv, s.edge[0], s.edge[1]) === 1);
  assert.equal(habit_row(TULIKO, HAB_HOP), ROW_HOP);
  const rows = acts(s, 2);   // her round sets her spot, then she begins
  assert.equal(s.pl.cr_hab[s.i], HAB_HOP, 'her tell');
  for (let k = 0; k < 20 && s.pl.cr_hab[s.i] !== HAB_NONE; k++) for (const y of acts(s, 1)) rows.add(y);
  assert.deepEqual([...rows].sort(), [s.edge[1], s.edge[1] + FOOT]);
  assert.ok((night_sleep_of(s.g.night, ID) & HOP_DAY_BIT) !== 0, 'once a day');
  assert.equal(s.g.night.fed[ID], 0, 'no bond from it');
});

test('the foot taken: she waits at the lip, and after three waits walks on without hopping; freed in time she hops', () => {
  const taken = hop_scene();
  game_set_pos(taken.g, taken.edge[0], taken.edge[1] + FOOT);
  acts(taken, 40);
  assert.equal(taken.pl.cr_hab[taken.i], HAB_NONE);
  assert.ok(taken.pl.cr_y[taken.i] < taken.edge[1] + FACE_ROWS, 'she did not hop');
  const freed = hop_scene();
  game_set_pos(freed.g, freed.edge[0], freed.edge[1] + FOOT);
  acts(freed, 6);
  assert.equal(freed.pl.cr_hab[freed.i], HAB_HOP, 'still waiting');
  assert.equal(freed.pl.cr_y[freed.i], freed.edge[1]);
  game_set_pos(freed.g, 1, 12);
  assert.ok(acts(freed, 20).has(freed.edge[1] + FOOT), 'then she hopped');
});

test('no hop in rain, at dusk, or where a way is dug through the rock', () => {
  const wet = hop_scene({ rain: 1 });
  acts(wet, 20);
  assert.equal(night_sleep_of(wet.g.night, ID) & HOP_DAY_BIT, 0);
  const dusk = hop_scene();
  dusk.g.spent = PART_FROM[PART_DUSK] + 20;
  acts(dusk, 20);
  assert.equal(night_sleep_of(dusk.g.night, ID) & HOP_DAY_BIT, 0);
  const dug = hop_scene();
  dug.lv.way_n = 1;
  dug.lv.way_x[0] = dug.edge[0];
  dug.lv.way_y[0] = dug.edge[1];
  acts(dug, 20);
  assert.equal(night_sleep_of(dug.g.night, ID) & HOP_DAY_BIT, 0, 'she hops only where the rock is whole');
  assert.equal(sites_tuliko_drop(dug.lv, dug.edge[0], dug.edge[1]), 0);
});

test('her words are the editor\'s, and her hop picture is the lean, the drop and the landing', () => {
  assert.equal(WORD_TELL[ROW_HOP], 'she stops at the edge · she looks down');
  assert.equal(WORD_NAME[ROW_HOP], 'hopping down a slope');
  assert.deepEqual(WORD_BEAT[ROW_HOP], ['she leans out', 'down she hops', 'she lands, sure-footed', 'and on she walks']);
  assert.deepEqual([HOP_LEAN, HOP_AIR, HOP_LAND], [0, 1, 2]);
  assert.equal(habit_sample(TULIKO, HAB_HOP), 0);
});
