// Unit tests of rules/check-her.mjs: the one place that says what the check button is about a creature. The rows of the ladder in order:
// the one in front (hands free: keep still; fruit: offer, or keep still when she plays, sleeps or was fed), a kind not known (unknown,
// or her name), a kind known with nothing in the hand (bring fruit), a creature near, and the nearest known one when the button would wait.
// Made-up open places. Run: node --test src/rules/check-her.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { check_label, check_label_slot } from './check-her.mjs';
import { front_new, FRONT_NONE, FRONT_LOIKA } from './front.mjs';
import {
  game_new, game_here, game_set_pos, game_set_cell, game_set_carry, game_set_phase, game_set_out, game_light_spend,
} from '../state/game.mjs';
import { night_met_add, night_fed_add } from '../state/night.mjs';
import { rest_idle_set } from '../state/rest.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { sites_new } from '../state/sites.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { MAP_W, PHASE_PLACE } from '../data/expedition.mjs';
import {
  CHECK_NONE, CHECK_STILL, CHECK_KEEP, CHECK_KEEP_TO, CHECK_OFFER, CHECK_UNKNOWN, CHECK_HER_NAME, CHECK_BRING_FRUIT,
} from '../data/codes.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { game_told_put, game_cr_hab_note } from '../state/creature-routine.mjs';
import { note_range } from './note.mjs';
import { cheb } from './cheb.mjs';
import { night_sleep_set } from '../state/night.mjs';
import { her_screen, tag_screen, tag_is_playing } from './her-screen.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_DUSK } from '../data/creatures.mjs';
import { DAY_PLAYED } from '../data/habit.mjs';
import { SP_WICKLE, SP_UNTUVA } from '../data/species.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { her_follow_put } from '../state/her.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;

// A Loika at (6, 5) and the explorer at (5, 5), in a place where nothing is veiled; `named` and `known` say what he knows of her.
function scene(named, known) {
  const game = game_new();
  game_set_cell(game, 3 * MAP_W + 8, 0);
  game_set_pos(game, 5, 5);
  game_cr_add(game, cr_spec({ id: ID, x: 6, y: 5, wary: 50, drive: 60 }));
  if (named === 1) night_met_add(game.night, ID, 1);
  const lv = level_make(place_hand(20, 16), blocked);
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  const front = front_new();
  front.kind = FRONT_LOIKA;
  front.slot = 0;
  if (known === 1) dock_known_add(game.dock, game_here(game).cr_sp[0]);
  return { game, lv, front };
}

test('in front, hands free: keep still, and the amber corners belong to her place in the list', () => {
  const s = scene(1, 1);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
  assert.equal(check_label_slot(), 0);
});

test('at camp by day the hold and the idle button read "until <part>"; at night too (to dawn); away from camp at night, or while a habit plays, never', () => {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  game_set_out(s.game, s.game.cell, 0);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);
  assert.equal(check_label(s.game, s.lv, { ...s.front, kind: FRONT_NONE }, CHECK_STILL), CHECK_KEEP_TO);   // the nearest known one at camp
  game_light_spend(s.game, 1560);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);   // dusk: until night
  game_light_spend(s.game, 120);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);   // night: until dawn
  const lone = scene(1, 0);
  game_set_phase(lone.game, PHASE_PLACE);
  game_set_out(lone.game, lone.game.cell, 0);
  const idle = { ...lone.front, kind: FRONT_NONE };
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_KEEP_TO);   // nobody to hold on: the rest to the next part
  assert.equal(check_label_slot(), -1);
  rest_idle_set(lone.game.rest, 0);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_STILL);   // the reference's one wait, as the parity players set it
  rest_idle_set(lone.game.rest, 1);
  game_light_spend(lone.game, 1680);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_KEEP_TO);   // night at camp: until dawn
  game_set_out(lone.game, lone.game.cell + 1, 0);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_STILL);   // away from camp at night: one wait
});

test('a habit playing in the place makes Keep still one beat: the plain words, not "until <part>"', () => {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  game_set_out(s.game, s.game.cell, 0);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);
  game_here(s.game).cr_hab[0] = 1;
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
});

test('in front with fruit in the hand: offer fruit; once fed today keep still instead', () => {
  const s = scene(1, 1);
  game_set_carry(s.game, 1);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_OFFER);
  night_fed_add(s.game.night, ID);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
});

test('nothing in front and no creature near: the other answer stays, and no creature is named', () => {
  const s = scene(1, 0);
  s.front.kind = FRONT_NONE;
  game_set_pos(s.game, 15, 12);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_NONE);
  assert.equal(check_label_slot(), -1);
});

test('when the button would only wait, the nearest known one within ten is kept still with', () => {
  const s = scene(1, 1);
  s.front.kind = FRONT_NONE;
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_STILL), CHECK_KEEP);
  assert.equal(check_label_slot(), 0);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_NONE);
});

test('a kind not known and a bolted one: unknown creature, or her name once she is named', () => {
  const s = scene(0, 0);
  game_here(s.game).cr_ease[0] = 255;   // bolted: not at ease, so no hold
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_UNKNOWN);
  night_met_add(s.game.night, ID, 1);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_HER_NAME);
});

test('a kind known that eats, with nothing in the hand and no hold to make: bring fruit', () => {
  const s = scene(1, 1);
  game_here(s.game).cr_ease[0] = 255;
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_BRING_FRUIT);
});

test('the Loika he follows, her habit playing in view, takes the button from another in front of him', () => {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  game_cr_add(s.game, cr_spec({ id: 9, x: 9, y: 5, wary: 50, drive: 60 }));
  night_met_add(s.game.night, 9, 2);
  game_here(s.game).cr_hab[1] = 1;
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
  assert.equal(check_label_slot(), 0);   // not followed: the one in front, as it was
  her_follow_put(s.game.her, 9);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
  assert.equal(check_label_slot(), 1);   // followed and playing: hers
  game_here(s.game).cr_hab[1] = 0;
  check_label(s.game, s.lv, s.front, CHECK_NONE);
  assert.equal(check_label_slot(), 0);   // her habit over: the one in front again
});

// Dusk, nothing in front, the explorer at (5, 5): Loika 8 stands near at (6, 5) and Loika 9 far at (9, 5), each at her own bed with her
// sleep recorded, so each sleeps until her habit is set to play.
function dusk() {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  game_set_out(s.game, s.game.cell, 0);
  game_light_spend(s.game, 1500);
  game_cr_add(s.game, cr_spec({ id: 9, x: 9, y: 5, wary: 50, drive: 60 }));
  night_met_add(s.game.night, 9, 2);
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < SLOT_N; k++) game_cr_haunts(s.game, i, k, k === SLOT_BED ? 0 : NO_SITE);
    game_cr_go(s.game, i, RT_DUSK, 5 * TILE_KEY + game_here(s.game).cr_x[i]);
    night_sleep_set(s.game.night, [ID, 9][i], DAY_PLAYED);
  }
  s.front.kind = FRONT_NONE;
  return s;
}
const keeps = (s) => { check_label(s.game, s.lv, s.front, CHECK_NONE); return check_label_slot(); };

test('he follows A, who sleeps; B plays and her tell was shown: the brackets are B\'s', () => {
  const s = dusk();
  her_follow_put(s.game.her, ID);
  assert.equal(keeps(s), 0);   // both sleep: the one he follows
  game_here(s.game).cr_hab[1] = 1;
  game_told_put(s.game, 9, 1);
  assert.equal(keeps(s), 1);
});

test('a sleeper nearer than the one who plays: the one who plays', () => {
  const s = dusk();
  game_here(s.game).cr_hab[1] = 1;
  assert.equal(keeps(s), 1);
});

test('nobody plays, two sleep: the one he follows, else the nearest', () => {
  const s = dusk();
  assert.equal(keeps(s), 0);
  her_follow_put(s.game.her, 9);
  assert.equal(keeps(s), 1);
});

test('two play: the one whose tell was shown, then the one he follows, then the nearest', () => {
  const s = dusk();
  game_here(s.game).cr_hab[0] = 1;
  game_here(s.game).cr_hab[1] = 1;
  assert.equal(keeps(s), 0);
  her_follow_put(s.game.her, 9);
  assert.equal(keeps(s), 1);
  game_told_put(s.game, ID, 1);
  assert.equal(keeps(s), 0);
});

test('two play: the one whose note at his range is still to make comes before one already noted, even when he follows the noted one', () => {
  const s = dusk();
  const place = game_here(s.game);
  place.cr_hab[0] = 1;
  place.cr_hab[1] = 1;
  her_follow_put(s.game.her, ID);   // he follows the nearer one (slot 0)
  game_cr_hab_note(s.game, 0, note_range(cheb(place.cr_x[0], place.cr_y[0], s.game.x, s.game.y)));
  assert.equal(keeps(s), 1);   // slot 0 is noted: the button goes to the other
  game_cr_hab_note(s.game, 1, note_range(cheb(place.cr_x[1], place.cr_y[1], s.game.x, s.game.y)));
  assert.equal(keeps(s), 0);   // both noted: the one he follows, as before
});

test('the name tag stands on the one the brackets stand on, not on the nearer named one', () => {
  const s = dusk();
  night_met_add(s.game.night, ID, 1);
  game_here(s.game).cr_hab[1] = 1;
  assert.equal(her_screen(s.game, s.lv), ID);   // the nearest named one
  assert.equal(tag_screen(s.game, s.lv, ID), 9);
});

test('the name tag stands on a named Wickle who plays, a kind with no routine, not on the nearer Loika', () => {
  const s = dusk();
  game_here(s.game).cr_sp[1] = SP_WICKLE;
  s.game.night.named[9] = 1;
  game_here(s.game).cr_hab[1] = 1;
  dock_known_add(s.game.dock, SP_WICKLE);
  assert.equal(keeps(s), 1);
  assert.equal(tag_screen(s.game, s.lv, ID), 9);
});

test('he faces A: the brackets and the name are hers, whether she is awake or sleeps, while B sleeps or plays elsewhere', () => {
  const s = dusk();
  night_met_add(s.game.night, ID, 1);
  const place = game_here(s.game);
  s.front.kind = FRONT_LOIKA;
  s.front.slot = 0;
  const tag = () => tag_screen(s.game, s.lv, her_screen(s.game, s.lv), keeps(s));
  assert.equal(tag(), ID);   // both sleep
  night_sleep_set(s.game.night, ID, 0);
  assert.equal(tag(), ID);   // A awake, B asleep
  place.cr_hab[1] = 1;
  assert.equal(tag(), ID);   // B plays
  her_follow_put(s.game.her, 9);
  assert.equal(tag(), 9);    // B plays and he follows her: brackets and name are B's
});

test('tag_is_playing: true for the one who plays or sleeps in view, not for another', () => {
  const s = dusk();
  game_here(s.game).cr_hab[1] = 1;
  assert.deepEqual([tag_is_playing(s.game, s.lv, 9), tag_is_playing(s.game, s.lv, ID), tag_is_playing(s.game, s.lv, -1)], [1, 0, 0]);
  game_here(s.game).cr_sp[1] = SP_UNTUVA;   // her trundle walks her: her name slides with her
  assert.equal(tag_is_playing(s.game, s.lv, 9), 0);
});
