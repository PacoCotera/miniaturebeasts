// Her bed line (follow_bed_here) and what it changes: the hold's stops (keep.mjs), the check beside a new print (check-her.mjs) and
// the page the menu opens (her-screen.mjs). Run: node --test src/rules/bed-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keep_still } from './keep.mjs';
import { follow_bed_here } from './follow.mjs';
import { check_label } from './check-her.mjs';
import { her_screen } from './her-screen.mjs';
import { front_new, front_find } from './front.mjs';
import {
  game_new, game_set_pos, game_set_cell, game_light_spend, game_notes_reset, game_set_facing, game_set_phase, game_set_out, game_here,
} from '../state/game.mjs';
import { night_met_add, night_fed_add } from '../state/night.mjs';
import { her_keep_put, her_keep_place, her_follow_put } from '../state/her.mjs';
import { sites_new } from '../state/sites.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { MAP_W, PHASE_PLACE } from '../data/expedition.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_DUSK, RT_MORNING } from '../data/creatures.mjs';
import { KEEP_WEATHER, KEEP_TELL } from '../data/ease.mjs';
import { MSG_KEPT, CHECK_KEEP, CHECK_READ_PRINTS } from '../data/codes.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { HAB_SLEEP } from '../data/habit.mjs';
import { game_told_put, game_cr_hab_start } from '../state/creature-routine.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const ID = 8;
const OTHER = 9;
const COLUMN = 8;

// Loika 8 fed, her bed at (5, 5) and the explorer two tiles from it: her bed line shows. A second Loika (9) stands at (9, 9) on `rt`.
function scene(spent, rt_other) {
  const game = game_new();
  game_set_phase(game, PHASE_PLACE);
  game_set_cell(game, 3 * MAP_W + COLUMN, 0);
  game_set_pos(game, 7, 5);
  game_light_spend(game, spent);
  for (const [id, x, y, rt] of [[ID, 19, 15, RT_MORNING], [OTHER, 9, 9, rt_other]]) {
    const i = game_cr_add(game, cr_spec({ id, x, y, wary: 50, drive: 60 }));
    for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, slot === SLOT_BED ? 0 : NO_SITE);
    game_cr_go(game, i, rt, y * TILE_KEY + x);
    night_met_add(game.night, id, 1 + id - ID);
  }
  night_fed_add(game.night, ID);
  her_keep_put(game.her, ID, PART_NIGHT, 5 * 256 + 5, HINT_BED);
  her_keep_place(game.her, ID, game.cell);
  her_follow_put(game.her, ID);
  const lv = level_make(place_hand(20, 16), Uint8Array.from([0, 1]));
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  game_notes_reset(game);
  return { game, lv };
}
const why_of = (game) => game.note_a[Array.from(game.note_kind.subarray(0, game.note_n)).indexOf(MSG_KEPT)];

test('her bed line is shown within two tiles of her bed, and not from three', () => {
  const s = scene(300, RT_MORNING);
  assert.equal(follow_bed_here(s.game, s.lv), ID);
  game_set_pos(s.game, 8, 5);
  assert.equal(follow_bed_here(s.game, s.lv), -1);
});

test('at her bed line, rain starting does not stop the hold; elsewhere it does', () => {
  const s = scene(300, RT_MORNING);
  weather_band_set(s.game.weather, 5.5, 1, 0);
  keep_still(s.game, s.lv, null, -1);
  assert.notEqual(why_of(s.game), KEEP_WEATHER);
  const far = scene(300, RT_MORNING);
  game_set_pos(far.game, 12, 5);
  weather_band_set(far.game.weather, 5.5, 1, 0);
  keep_still(far.game, far.lv, null, -1);
  assert.equal(why_of(far.game), KEEP_WEATHER);
});

test('at her bed line, another Loika\'s tell does not stop the hold; elsewhere it does', () => {
  const s = scene(1545, RT_DUSK);
  keep_still(s.game, s.lv, null, -1);
  assert.notEqual(why_of(s.game), KEEP_TELL);
  const far = scene(1545, RT_DUSK);
  game_set_pos(far.game, 12, 5);
  keep_still(far.game, far.lv, null, -1);
  assert.equal(why_of(far.game), KEEP_TELL);
});

test('her bed line: Keep still comes before a new print (check_label)', () => {
  const s = scene(300, RT_MORNING);
  const front = front_new();
  front_find(s.game, s.lv, front);
  assert.equal(check_label(s.game, s.lv, front, CHECK_READ_PRINTS), CHECK_KEEP);
  game_set_pos(s.game, 12, 5);
  front_find(s.game, s.lv, front);
  assert.equal(check_label(s.game, s.lv, front, CHECK_READ_PRINTS), CHECK_READ_PRINTS, 'away from her bed: as today');
});

test('her page: with none faced, the followed fed Loika in sight comes before the nearest', () => {
  const s = scene(300, RT_MORNING);
  game_set_pos(s.game, 8, 8);
  game_set_facing(s.game, 0);
  assert.equal(her_screen(s.game, s.lv), ID, 'the other stands nearer (9, 9), the followed fed one is hers');
  her_follow_put(s.game.her, OTHER);
  assert.equal(her_screen(s.game, s.lv), OTHER);
});

// The rest at camp (the check's "Keep still · until <part>") with HER tell playing, so her line shows her tell and not the bed: another
// Loika's tell starting, and the rain turning, do not end it; the part of day turning does (e1-first-day-smooth-2).
function camp_scene(spent, rt_other) {
  const s = scene(spent, rt_other);
  game_set_out(s.game, s.game.cell, 0);
  const place = game_here(s.game);
  const her = 0;
  place.cr_x[her] = 8;
  place.cr_y[her] = 6;
  game_cr_hab_start(s.game, her, HAB_SLEEP, 0, 99);
  game_told_put(s.game, ID, 1);
  assert.equal(follow_bed_here(s.game, s.lv), -1, 'her tell plays: the top line shows no bed');
  return s;
}

test('the rest at camp with her tell playing: another Loika\'s tell does not end it', () => {
  const s = camp_scene(1545, RT_DUSK);
  keep_still(s.game, s.lv, null, -1);
  assert.notEqual(why_of(s.game), KEEP_TELL);
});

test('the rest at camp with her tell playing: the rain turning does not end it', () => {
  const s = camp_scene(300, RT_MORNING);
  weather_band_set(s.game.weather, 5.5, 1, 0);
  keep_still(s.game, s.lv, null, -1);
  assert.notEqual(why_of(s.game), KEEP_WEATHER);
});
