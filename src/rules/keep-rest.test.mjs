// Unit tests of the rest at camp (rules/keep.mjs): at the flag by day a hold is a rest to the next part of day's first light, run in
// slices of KEEP_MAX (the first in the press, the others by keep_rest_next); a warned strike and a lost plate end it; from dusk on, and
// away from the flag, a hold is ten. Made-up open places.
// Run: node --test src/rules/keep-rest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keep_still, keep_menu_wait, keep_rest_left, keep_rest_next, keep_wait_row, keep_runs_to_part } from './keep.mjs';
import { day_part } from '../state/night.mjs';
import { MENU_WAIT_NONE } from '../data/end.mjs';
import { COST_WAIT } from '../data/day.mjs';
import { press_rest_slice } from './press.mjs';
import {
  game_here, game_new, game_set_pos, game_set_cell, game_set_phase, game_set_out, game_light_spend, game_notes_reset,
} from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { sites_new } from '../state/sites.mjs';
import { strike_ms_set, strike_stray_set } from '../state/strike.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { SCOPE_PLACE } from '../data/strike.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { MAP_W, PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_MORNING } from '../data/creatures.mjs';
import { KEEP_MAX, KEEP_TEN, KEEP_PART, KEEP_WARN, KEEP_PLATE } from '../data/ease.mjs';
import { MSG_KEPT } from '../data/codes.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { keep_line } from '../ui/keep-lines.mjs';
import { lines_check } from '../ui/lines.mjs';
import { status_new } from './status.mjs';
import { CHECK_KEEP_TO } from '../data/codes.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;
const CELL = 3 * MAP_W + 8;

// A named Loika asleep nowhere near (11 tiles off), the explorer at the flag's place in the cell the expedition set out from, the clock
// at `spent`; her tile is veiled, so no note is written. `at_flag` 0 puts the flag in another cell.
function scene(spent, at_flag = 1) {
  const game = game_new();
  game_set_cell(game, CELL, 0);
  game_set_phase(game, PHASE_PLACE);
  game_set_out(game, at_flag === 1 ? CELL : CELL + 1, 0);
  game_set_pos(game, 16, 5);
  game_light_spend(game, spent);
  const i = game_cr_add(game, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, slot === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(game, i, RT_MORNING, 5 * TILE_KEY + 5);
  night_met_add(game.night, ID, 1);
  const lv = level_make(place_hand(20, 16), blocked);
  lv.veilable.fill(0);
  lv.veilable[5 * 20 + 5] = 1;
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  game_notes_reset(game);
  return { game, lv, i };
}
const kinds = (game) => Array.from(game.note_kind.subarray(0, game.note_n));
const why_of = (game) => game.note_a[kinds(game).indexOf(MSG_KEPT)];

// The rest goes on one slice at a time, as the frame asks, until it is over; how many slices ran after the first.
function run_out(s) {
  let slices = 0;
  while (s.game.rest.on === 1) { keep_rest_next(s.game, s.lv, null); slices += 1; }
  return slices;
}

test('the light a hold at camp runs for: to the next part from dawn through dusk, to dawn at night, none away from the flag', () => {
  assert.equal(keep_rest_left(scene(0).game), 150);
  assert.equal(keep_rest_left(scene(300).game), 300);
  assert.equal(keep_rest_left(scene(1049).game), 1);
  assert.equal(keep_rest_left(scene(1499).game), 1);
  assert.equal(keep_rest_left(scene(1500).game), 150);
  assert.equal(keep_rest_left(scene(1649).game), 1);
  assert.equal(keep_rest_left(scene(1650).game), 150);   // at night at camp: to the new day's first light
  assert.equal(keep_rest_left(scene(1680).game), 120);
  assert.equal(keep_rest_left(scene(300, 0).game), 0);
  assert.equal(keep_rest_left(scene(1680, 0).game), 0);   // away from camp at night: one plain wait
});

test('at camp by day the hold rests to the next part: a first slice in the press, the others a frame each, the line when it ends', () => {
  const s = scene(300);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 300 + KEEP_MAX);
  assert.equal(s.game.rest.on, 1);
  assert.equal(kinds(s.game).includes(MSG_KEPT), false);   // it says so when it ends
  assert.equal(run_out(s), 29);
  assert.equal(s.game.spent, 600);   // the next part's first light (600)
  assert.equal(why_of(s.game), KEEP_PART);
  assert.equal(keep_line({ msg_a: KEEP_PART }), 'Kept still · the day turned');
  assert.equal(s.game.presses, 1);   // one press, whatever its slices
});

test("the menu's Wait rests to the next part with no creature held, at camp or away from it; at night, at camp or away, it runs to dawn", () => {
  const s = scene(300);
  keep_menu_wait(s.game, s.lv, null);
  assert.equal(s.game.rest.on, 1);
  assert.equal(s.game.rest.slot, -1, 'no creature to hold on');
  assert.equal(run_out(s), 29);
  assert.equal(s.game.spent, 600);
  assert.equal(why_of(s.game), KEEP_PART);
  assert.equal(s.game.presses, 1);
  const away = scene(300, 0);
  keep_menu_wait(away.game, away.lv, null);
  assert.equal(away.game.rest.on, 1, 'away from camp it is a rest too');
  assert.equal(run_out(away), 29);
  assert.equal(away.game.spent, 600);
  assert.equal(why_of(away.game), KEEP_PART, 'and it says why it stopped');
  const dusk = scene(1560);
  keep_menu_wait(dusk.game, dusk.lv, null);
  assert.ok(dusk.game.spent > 1560 + COST_WAIT, 'dusk rests on past one light (a tell at her bed ended it at 1575 here)');
  const night = scene(1680, 0);
  keep_menu_wait(night.game, night.lv, null);
  assert.equal(night.game.rest.on, 1, 'away from camp at night it is a rest to dawn too');
  assert.equal(night.game.rest.camp, 0, 'and not a camp rest: no dawn card');
  run_out(night);
  assert.equal(night.game.days, 1, 'it ends in the new day');
  assert.equal(day_part(night.game.spent), 0);
  assert.equal(why_of(night.game), KEEP_PART);
  const camp = scene(1680);
  keep_menu_wait(camp.game, camp.lv, null);
  assert.equal(camp.game.rest.on, 1, 'at camp at night it is a rest to dawn');
  run_out(camp);
  assert.equal(camp.game.days, 1, 'it ends in the new day');
  assert.equal(day_part(camp.game.spent), 0);
  assert.equal(why_of(camp.game), KEEP_PART);
});

test("the menu's Wait row: none outside a place, dawn at night, at camp or away, else the part of day the rest runs to", () => {
  const camp = scene(900);
  assert.equal(keep_wait_row(camp.game), day_part(900) + 1);
  assert.equal(keep_wait_row(scene(300, 0).game), day_part(300) + 1);
  assert.equal(keep_wait_row(scene(1560).game), day_part(1560) + 1);
  assert.equal(keep_wait_row(scene(1680, 0).game), 0);   // 'until dawn' away from camp too
  assert.equal(keep_wait_row(scene(1680).game), 0);   // 'until dawn'
  const reach = scene(300);
  game_set_phase(reach.game, PHASE_MAP);
  assert.equal(keep_wait_row(reach.game), MENU_WAIT_NONE);
});

test('a rest of ten light or less is one slice and is over in the press', () => {
  const s = scene(592);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.spent, 600);
  assert.equal(s.game.rest.on, 0);
  assert.equal(why_of(s.game), KEEP_PART);
});

test('a warned strike ends the rest at its first slice', () => {
  const s = scene(300);
  strike_ms_set(s.game.strike, CELL, 99999);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.rest.on, 0);
  assert.equal(s.game.spent, 301);
  assert.equal(why_of(s.game), KEEP_WARN);
  assert.equal(keep_line({ msg_a: why_of(s.game) }), 'Kept still · lightning is warned');
});

test("the menu's Wait goes on through a strike that cannot land on him and stops at one that lands where he stands", () => {
  const miss = scene(300);
  weather_band_set(miss.game.weather, 7, 1, 0);   // rain over his column
  strike_stray_set(miss.game.strike, { at: miss.game.acts, scope: SCOPE_PLACE, cell: CELL, x: 3, y: 3 });
  keep_menu_wait(miss.game, miss.lv, null);
  assert.equal(miss.game.rest.on, 1, 'a strike aimed at another tile does not stop it');
  const hit = scene(300);
  weather_band_set(hit.game.weather, 7, 1, 0);
  strike_stray_set(hit.game.strike, { at: hit.game.acts, scope: SCOPE_PLACE, cell: CELL, x: 16, y: 5 });
  keep_menu_wait(hit.game, hit.lv, null);
  assert.equal(hit.game.rest.on, 0);
  assert.ok([KEEP_WARN, KEEP_PLATE].includes(why_of(hit.game)), 'a strike that lands on him still stops it');
});

test('away from the flag a hold is ten light as before', () => {
  const s = scene(300, 0);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.rest.on, 0);
  assert.equal(s.game.spent, 300 + KEEP_MAX);
  assert.equal(why_of(s.game), KEEP_TEN);
});

test('from dusk on a hold is no rest: at most ten light, over in the press', () => {
  const s = scene(1505);
  keep_still(s.game, s.lv, null, s.i);
  assert.equal(s.game.rest.on, 0);
  assert.ok(s.game.spent <= 1505 + KEEP_MAX);
});

test('each slice settles the box: the hold\'s line is the message when the rest ends', () => {
  const s = scene(300);
  keep_still(s.game, s.lv, null, s.i);
  while (s.game.rest.on === 1) press_rest_slice(s.game, s.lv, null);
  assert.equal(s.game.msg_kind, MSG_KEPT);
  assert.equal(s.game.msg_a, KEEP_PART);
});

test('the check button reads "Keep still · until <part>" at camp', () => {
  const st = { ...status_new(), check: CHECK_KEEP_TO, part: 2 };
  assert.equal(lines_check(st), 'Keep still · until afternoon');
  assert.equal(lines_check({ ...st, part: 5 }), 'Keep still · until dawn');
});

test('her pod lying in his place at night: the plain button is no rest to the next part; the menu\'s Wait row still is', () => {
  const s = scene(1700);
  assert.equal(keep_runs_to_part(s.game, -1), 1);
  const pod = game_here(s.game).pod;
  pod.count = 1;
  pod.loika[0] = ID;
  pod.hid[0] = 0;
  assert.equal(keep_runs_to_part(s.game, -1), 0);
  assert.equal(keep_runs_to_part(s.game, s.i), 0);
  assert.ok(keep_rest_left(s.game) > 0);   // the menu's Wait row runs on keep_rest_left: it is not touched
  pod.hid[0] = 1;
  assert.equal(keep_runs_to_part(s.game, -1), 1);
  const day = scene(300);   // by day no pod lies: the press is as it was
  game_here(day.game).pod.count = 1;
  game_here(day.game).pod.loika[0] = ID;
  assert.equal(keep_runs_to_part(day.game, -1), 1);
});

test('her pod lying in his place at night: one press of Keep still is one wait, with another Loika held in view or with none', () => {
  for (const held of [true, false]) {
    const s = scene(1700);
    const pod = game_here(s.game).pod;
    pod.count = 1;
    pod.loika[0] = ID;
    pod.hid[0] = 0;
    keep_still(s.game, s.lv, null, held ? s.i : -1);
    assert.equal(s.game.spent, 1700 + COST_WAIT);
    assert.equal(s.game.rest.on, 0);
    pod.hid[0] = 1;   // no pod to take: the press runs to dawn as before
    keep_still(s.game, s.lv, null, held ? s.i : -1);
    assert.ok(s.game.spent > 1700 + COST_WAIT + 1 || s.game.rest.on === 1);
  }
});
