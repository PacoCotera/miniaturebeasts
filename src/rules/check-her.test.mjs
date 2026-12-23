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
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { her_follow_put } from '../state/her.mjs';
import { follow_best } from './follow.mjs';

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

test('at camp by day the hold and the idle button read "until <part>"; at night, or while a habit plays, never', () => {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  game_set_out(s.game, s.game.cell, 0);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);
  assert.equal(check_label(s.game, s.lv, { ...s.front, kind: FRONT_NONE }, CHECK_STILL), CHECK_KEEP_TO);   // the nearest known one at camp
  game_light_spend(s.game, 520);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP_TO);   // dusk: until night
  game_light_spend(s.game, 40);
  assert.equal(check_label(s.game, s.lv, s.front, CHECK_NONE), CHECK_KEEP);
  const lone = scene(1, 0);
  game_set_phase(lone.game, PHASE_PLACE);
  game_set_out(lone.game, lone.game.cell, 0);
  const idle = { ...lone.front, kind: FRONT_NONE };
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_KEEP_TO);   // nobody to hold on: the rest to the next part
  assert.equal(check_label_slot(), -1);
  rest_idle_set(lone.game.rest, 0);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_STILL);   // the reference's one wait, as the parity players set it
  rest_idle_set(lone.game.rest, 1);
  game_light_spend(lone.game, 560);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_STILL);   // night: one wait
  game_set_out(lone.game, lone.game.cell + 1, 0);
  assert.equal(check_label(lone.game, lone.lv, idle, CHECK_STILL), CHECK_STILL);   // away from camp: one wait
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

test('two play a habit in sight: the brackets and the button take the one the line names, not the first of the list', () => {
  const s = scene(1, 1);
  game_set_phase(s.game, PHASE_PLACE);
  s.front.kind = FRONT_NONE;
  const place = game_here(s.game);
  game_cr_add(s.game, cr_spec({ id: 9, x: 11, y: 5, wary: 50, drive: 60 }));
  night_met_add(s.game.night, 9, 2);
  place.cr_hab[0] = 1;
  place.cr_hab[1] = 1;
  const named = follow_best(s.game, s.lv);
  assert.ok(named === 8 || named === 9);
  check_label(s.game, s.lv, s.front, CHECK_NONE);
  assert.equal(place.cr_id[check_label_slot()], named);
  s.game.told.add(9);
  place.cr_x[1] = 9;   // she plays farther than the first of the list, and her tell was shown: the line is hers
  assert.equal(follow_best(s.game, s.lv), 9);
  check_label(s.game, s.lv, s.front, CHECK_NONE);
  assert.equal(check_label_slot(), 1);
});
