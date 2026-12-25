// Unit test of the sight and the Call's reach. Run: node --test src/state/night.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_cell, game_light_spend } from './game.mjs';
import { weather_bank_set } from './weather.mjs';
import { game_set_phase } from './game.mjs';
import { game_set_partner, game_partner_stay } from './partner.mjs';
import { partner_lights, partner_glow_reach } from './partner-lights.mjs';
import { dock_mibi_add } from './dock.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { SP_TUIKIS, SP_LOIKA, SP_UNTUVA, SP_AZKON, SP_PEPLOS, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import {
  GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE, SHELL_AMBER, SHELL_CORAL, SHELL_SAGE,
} from '../data/hold.mjs';
import { PARTNER_CALL_FOG, PARTNER_HEEL, PARTNER_STAY } from '../data/partner.mjs';
import { TILE } from '../data/walk.mjs';
import {
  sight_d2, sight_call_reach,
  night_is_named, night_met_add, night_fed_add, night_fed_of, night_sleep_set, night_sleep_of, night_calm_of,
  night_calm_set, night_calm_came, night_calm_clear, night_has_page,
} from './night.mjs';
import { pod_shell } from './pod-shell.mjs';
import { DAY_LOST, DAY_NONE, CW_NONE, CW_BUSY, CW_DRAWN, CW_CAME } from '../data/habit.mjs';
import { SIGHT_NIGHT_SQ, ID_MAX, VISITOR_ID_BASE } from '../data/night.mjs';
import { SIGHT_FOG_SQ } from '../data/weather.mjs';
import { PART_FROM, PART_NIGHT, CALL_R_NIGHT } from '../data/day.mjs';
import { CALL_R } from '../data/walk.mjs';
import { MAP_W } from '../data/expedition.mjs';

const CELL = 8 * MAP_W + 8;

function in_bank_game() {
  const g = game_new();
  game_set_cell(g, CELL, 0);
  weather_bank_set(g.weather, { x: 8.5, y: 8.5, dx: 0, dy: 0, at: 3 });
  g.acts = 3;
  return g;
}

test('by day outside the bank there is no limit and the Call reaches 7', () => {
  const g = game_new();
  game_set_cell(g, CELL, 0);
  assert.equal(sight_d2(g), 0);
  assert.equal(sight_call_reach(g), CALL_R);
});

test('by day in the bank sight is 20 squared and the Call reaches 4', () => {
  const g = in_bank_game();
  assert.equal(sight_d2(g), SIGHT_FOG_SQ);
  assert.equal(SIGHT_FOG_SQ, 20);
  assert.equal(sight_call_reach(g), CALL_R_NIGHT);
});

test('a bank not yet started, or one he is not in, changes nothing', () => {
  const g = in_bank_game();
  g.acts = 2;
  assert.equal(sight_d2(g), 0);
  g.acts = 3;
  game_set_cell(g, 1 * MAP_W + 1, 0);
  assert.equal(sight_d2(g), 0);
  assert.equal(sight_call_reach(g), CALL_R);
});

test('at night the lamp\'s 12, in the bank too (the smaller of the two); the reach is 4', () => {
  const g = in_bank_game();
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  assert.equal(sight_d2(g), SIGHT_NIGHT_SQ);
  game_set_cell(g, 1 * MAP_W + 1, 0);
  assert.equal(sight_d2(g), SIGHT_NIGHT_SQ);
  assert.equal(sight_call_reach(g), CALL_R_NIGHT);
});

test('a creature is named once met; a visitor\'s id is never named, and asking does not read past the table', () => {
  const g = game_new();
  assert.equal(night_is_named(g.night, 5), 0);
  night_met_add(g.night, 5, 1);
  assert.equal(night_is_named(g.night, 5), 1);
  assert.equal(night_is_named(g.night, ID_MAX), 0);
  assert.equal(night_is_named(g.night, VISITOR_ID_BASE + 5), 0);
  assert.equal(night_met_add(g.night, VISITOR_ID_BASE + 5, 1), 0);
  assert.equal(g.night.met_n, 1);
});

test('a creature of a later turn (id 802) named at five sightings is one row of the met list, and is named', () => {
  const g = game_new();
  const added = [1, 2, 3, 4, 5].map(() => night_met_add(g.night, 802, 3));
  assert.deepEqual(added, [1, 0, 0, 0, 0]);
  assert.equal(g.night.met_n, 1);
  assert.equal(g.night.met_id[0], 802);
  assert.equal(night_is_named(g.night, 802), 1);
});

test('the fed and sleep records of an id past the table, a visitor\'s, say none and never read past it', () => {
  const g = game_new();
  night_fed_add(g.night, 5);
  night_sleep_set(g.night, 5, DAY_LOST);
  assert.deepEqual([night_fed_of(g.night, 5), night_sleep_of(g.night, 5)], [1, DAY_LOST]);
  for (const id of [ID_MAX, VISITOR_ID_BASE + 5]) {
    assert.deepEqual([night_fed_of(g.night, id), night_sleep_of(g.night, id)], [0, DAY_NONE], 'id ' + id);
  }
});

test('the day\'s calm window: how it went and whether the drawn one came are kept apart, and a new day clears both', () => {
  const g = game_new();
  assert.equal(night_calm_of(g.night, 8), CW_NONE);
  night_calm_came(g.night, 8);
  night_calm_set(g.night, 8, CW_BUSY);
  assert.equal(night_calm_of(g.night, 8), CW_BUSY);
  assert.equal(g.night.calm_win[8], CW_BUSY | CW_CAME);
  night_calm_set(g.night, 8, CW_DRAWN);
  assert.equal(g.night.calm_win[8], CW_DRAWN | CW_CAME);
  night_calm_clear(g.night);
  assert.equal(g.night.calm_win[8], 0);
});

test('a named Untuva, a named Loika and a named Tuikis have a page', () => {
  const g = game_new();
  for (const [id, kind] of [[1, 0], [2, 2], [3, 1]]) { g.night.named[id] = 1; g.night.name_no[id] = kind * 256 + 1; }
  assert.deepEqual([1, 2, 3, 4].map((id) => night_has_page(g.night, id)), [1, 1, 1, 0]);
});

// A Tuikis (or another kind) walks with him in a made-up place.
function with_partner(kind) {
  const g = in_bank_game();
  g.acts = 2;   // out of the bank until a test steps in
  dock_mibi_add(g.dock, 1, kind, 0);
  game_set_partner(g, 0);
  game_set_phase(g, PHASE_PLACE);
  game_partner_stay(g, PARTNER_HEEL);
  return g;
}

test('a Tuikis at his heel: the Call reaches 6 in the bank, 4 at night outside it; the night lit is 5 tiles, 5 x 5 and 240 px', () => {
  const g = with_partner(SP_TUIKIS);
  assert.equal(partner_lights(g), 1);
  assert.equal(partner_glow_reach(g), 5);
  assert.equal(sight_call_reach(g), CALL_R);
  g.acts = 3;
  assert.equal(sight_call_reach(g), PARTNER_CALL_FOG);
  g.acts = 2;
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  assert.equal(sight_call_reach(g), CALL_R_NIGHT);
  assert.equal(sight_d2(g), 25);
  g.acts = 3;
  assert.equal(sight_d2(g), SIGHT_FOG_SQ);   // at night in the bank the smaller of the two, as without her
  g.dock.mibi_vigour[0] = 50;   // the lowest vigour: the glow lights 4 tiles, the Call in a bank stays 6
  assert.equal(sight_call_reach(g), PARTNER_CALL_FOG);
  g.acts = 2;
  assert.equal(partner_glow_reach(g), 4);
  assert.equal(sight_d2(g), 16);
});

test('told to stay, of another kind, or with none: nothing changes', () => {
  const g = with_partner(SP_TUIKIS);
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  game_partner_stay(g, PARTNER_STAY);
  assert.deepEqual([partner_lights(g), sight_d2(g)], [0, SIGHT_NIGHT_SQ]);
  const other = with_partner(SP_LOIKA);
  game_light_spend(other, PART_FROM[PART_NIGHT]);
  assert.deepEqual([partner_lights(other), sight_d2(other)], [0, SIGHT_NIGHT_SQ]);
  const none = in_bank_game();
  game_light_spend(none, PART_FROM[PART_NIGHT]);
  assert.deepEqual([partner_lights(none), sight_d2(none)], [0, SIGHT_NIGHT_SQ]);
});

test('a sleeper\'s pod wears her kind\'s shell, in any land; any other pod keeps its ground\'s', () => {
  assert.deepEqual([pod_shell(3, SP_UNTUVA, GROUND_MEADOW), pod_shell(4, SP_LOIKA, GROUND_POND)], [GROUND_CAVE, GROUND_MEADOW]);
  assert.deepEqual([pod_shell(5, SP_TUIKIS, GROUND_CAVE), pod_shell(5, SP_TUIKIS, GROUND_MEADOW)], [GROUND_WOOD, GROUND_WOOD]);
  assert.deepEqual([pod_shell(-1, SP_TUIKIS, GROUND_ROCK), pod_shell(6, SP_AZKON, GROUND_POND)], [GROUND_ROCK, GROUND_POND]);
  assert.deepEqual([pod_shell(7, SP_PEPLOS, GROUND_ROCK), pod_shell(7, SP_WICKLE, GROUND_POND), pod_shell(7, SP_TULIKO, GROUND_CAVE)],
    [SHELL_AMBER, SHELL_CORAL, SHELL_SAGE]);
});
