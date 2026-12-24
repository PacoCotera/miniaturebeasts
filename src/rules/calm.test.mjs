// Unit tests of the calm window (rules/calm.mjs): the window of the day against the reference's calmWindow, the draw of the nearest free
// wary creature, the one that comes in over the edge, the visitor's walk and how it ends, and the day's record. Made-up open places.
// Run: node --test src/rules/calm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { calm_window, calm_world, calm_visit } from './calm.mjs';
import { creatures_tick } from './creatures.mjs';
import { scene, wild, step_of, GAIT_CREEP } from './wild-scene.test.mjs';
import { doings_new } from './haunts.mjs';
import { game_light_spend } from '../state/game.mjs';
import { game_cr_haunts } from '../state/creature.mjs';
import { game_cr_bolt } from '../state/creature-routine.mjs';
import { night_calm_of } from '../state/night.mjs';
import { NO_SITE, NO_VISITOR, SLOT_N, SLOT_BED, ST_IDLE } from '../data/creatures.mjs';
import { VISITOR_ID_BASE } from '../data/night.mjs';
import { DAY_LIGHT } from '../data/day.mjs';
import { day_recorded, day_in_force } from '../../parity/start.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { HAB_SLEEP, CW_DRAWN, CW_BUSY, CW_ALONE, CW_OFF, CW_CAME, CALM_ARRIVE } from '../data/habit.mjs';

// The reference's calmWindow (logic/habits.mjs, commit f901589) for the seed, the Loika's id, the day and an early (0) or late (1) routine:
// [seed, id, day, late, from, to], read off the reference's own code.
const REFERENCE = [
  [7, 8, 1, 0, 127, 139], [7, 8, 1, 1, 427, 439], [7, 8, 2, 0, 108, 120], [7, 8, 2, 1, 108, 120], [7, 8, 3, 0, 413, 425],
  [7, 8, 3, 1, 518, 530], [7, 8, 4, 0, 482, 494], [7, 8, 4, 1, 536, 548], [7, 40, 1, 0, 474, 486], [7, 40, 1, 1, 534, 546],
  [7, 40, 2, 0, 376, 388], [7, 40, 2, 1, 508, 520], [7, 40, 3, 0, 204, 216], [7, 40, 3, 1, 354, 366], [7, 40, 4, 0, 405, 417],
  [7, 40, 4, 1, 516, 528], [7, 276, 1, 0, 322, 334], [7, 276, 1, 1, 533, 545], [7, 276, 2, 0, 21, 33], [7, 276, 2, 1, 126, 138],
  [7, 276, 3, 0, 157, 169], [7, 276, 3, 1, 157, 169], [7, 276, 4, 0, 332, 344], [7, 276, 4, 1, 536, 548], [33, 8, 1, 0, 2, 14],
  [33, 8, 1, 1, 54, 66], [33, 8, 2, 0, 19, 31], [33, 8, 2, 1, 117, 129], [33, 8, 3, 0, 221, 233], [33, 8, 3, 1, 371, 383],
  [33, 8, 4, 0, 233, 245], [33, 8, 4, 1, 383, 395], [33, 40, 1, 0, 246, 258], [33, 40, 1, 1, 513, 525], [33, 40, 2, 0, 220, 232],
  [33, 40, 2, 1, 370, 382], [33, 40, 3, 0, 239, 251], [33, 40, 3, 1, 389, 401], [33, 40, 4, 0, 437, 449], [33, 40, 4, 1, 524, 536],
  [33, 276, 1, 0, 24, 36], [33, 276, 1, 1, 137, 149], [33, 276, 2, 0, 35, 47], [33, 276, 2, 1, 177, 189], [33, 276, 3, 0, 263, 275],
  [33, 276, 3, 1, 413, 425], [33, 276, 4, 0, 397, 409], [33, 276, 4, 1, 514, 526],
];

const HER = 8;
const WINDOW = { from: 0, to: 0 };

function doings_of(late) {
  const doings = doings_new();
  doings.late = late === 1 ? 100 : 0;
  return doings;
}

// A place with a named Loika (id 8, wary 50) at (12, 6) with her bed's haunt, the clock at the start of her window of world day 1.
function window_scene() {
  const play = scene(24, 12);
  play.g.trip.turn = 1;
  play.lv.cw.cell = 40;
  const her = wild(play, { id: HER, sp: 0, x: 12, y: 6, wary: 50, drive: 60 });
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(play.g, her, slot, slot === SLOT_BED ? 0 : NO_SITE);
  calm_window(play.lv.cw.seed, HER, 1, doings_of(0), WINDOW);
  game_light_spend(play.g, WINDOW.from);
  return { ...play, her };
}

function walk_tick(play) {
  creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

test('the window of the day is the reference\'s for 48 seeds, ids, days and routines (on the day it was read off, 600 light)', () => {
  day_recorded();
  for (const [seed, id, day, late, from, to] of REFERENCE) {
    assert.equal(calm_window(seed, id, day, doings_of(late), WINDOW), 1);
    assert.deepEqual([WINDOW.from, WINDOW.to], [from, to], `seed ${seed} id ${id} day ${day} late ${late}`);
  }
  day_in_force();
});

test('the nearest free wary creature is drawn to her haunt for the window, and she keeps it as her visitor', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 16, y: 6, bold: 40 });
  wild(play, { id: 51, sp: 2, x: 20, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visit_id[near], HER);
  assert.equal(play.pl.cr_visit_until[near], WINDOW.to + CALM_ARRIVE);
  assert.equal(play.pl.cr_visitor[play.her], 50);
  assert.equal(night_calm_of(play.g.night, HER), CW_DRAWN);
});

test('a bold creature is not wary, a hiding one is not free: the day says busy when only such are there', () => {
  const play = window_scene();
  wild(play, { id: 50, sp: 2, x: 16, y: 6, bold: 90 });
  const hiding = wild(play, { id: 51, sp: 2, x: 20, y: 6, bold: 40 });
  play.pl.cr_hide[hiding] = 1;
  calm_world(play.g, play.lv);
  assert.equal(night_calm_of(play.g.night, HER), CW_BUSY);
  assert.equal(play.pl.cr_visitor[play.her], NO_VISITOR);
});

test('one in a habit of its own, or already drawn to another, is not free', () => {
  const play = window_scene();
  const playing = wild(play, { id: 50, sp: 0, x: 16, y: 6, wary: 50, hab: HAB_SLEEP });
  const drawn = wild(play, { id: 51, sp: 2, x: 20, y: 6, bold: 40, visit_id: 99 });
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visit_id[playing], NO_VISITOR);
  assert.equal(play.pl.cr_visit_id[drawn], 99);
  assert.equal(night_calm_of(play.g.night, HER), CW_BUSY);
});

test('a place with no wary creature gets one from the next cell, in at the rim nearest her haunt, with the id 1000000 + its own', () => {
  const play = window_scene();
  play.g.roster.count = 1;
  play.g.roster.id[0] = 5;
  play.g.roster.sp[0] = 2;
  play.g.roster.cell[0] = 41;
  play.g.roster.bold[0] = 30;
  calm_world(play.g, play.lv);
  const at = play.pl.cr_n - 1;
  assert.equal(play.pl.cr_id[at], VISITOR_ID_BASE + 5);
  assert.deepEqual([play.pl.cr_x[at], play.pl.cr_y[at]], [8, 10]);
  assert.equal(play.pl.cr_edge_in[at], 1);
  assert.equal(play.pl.cr_bold[at], 30);
  assert.equal(play.pl.cr_visit_id[at], HER);
  assert.equal(night_calm_of(play.g.night, HER), CW_DRAWN);
});

test('with no wary creature in the place and none in the cells next to it the day says none', () => {
  const play = window_scene();
  play.g.roster.count = 1;
  play.g.roster.id[0] = 5;
  play.g.roster.sp[0] = 2;
  play.g.roster.cell[0] = 43;
  play.g.roster.bold[0] = 30;
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_n, 1);
  assert.equal(night_calm_of(play.g.night, HER), CW_ALONE);
});

test('outside her window nothing is drawn; a Loika who is hiding or gone draws no one', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 16, y: 6, bold: 40 });
  game_light_spend(play.g, DAY_LIGHT);
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visit_id[near], NO_VISITOR);
  const again = window_scene();
  const other = wild(again, { id: 50, sp: 2, x: 16, y: 6, bold: 40 });
  again.pl.cr_hide[again.her] = 1;
  calm_world(again.g, again.lv);
  assert.equal(again.pl.cr_visit_id[other], NO_VISITOR);
});

test('her visitor is forgotten once the window and the time to arrive are over', () => {
  const play = window_scene();
  wild(play, { id: 50, sp: 2, x: 16, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  game_light_spend(play.g, WINDOW.to - WINDOW.from + CALM_ARRIVE - 1);
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visitor[play.her], 50);
  game_light_spend(play.g, 1);
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visitor[play.her], NO_VISITOR);
});

test('the drawn creature walks to within two tiles of her and stays; the day says it came within four', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 20, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  for (let action = 0; action < 12; action++) walk_tick(play);
  assert.equal(Math.max(Math.abs(play.pl.cr_x[near] - 12), Math.abs(play.pl.cr_y[near] - 6)) <= 2, true);
  assert.equal((play.g.night.calm_win[HER] & CW_CAME) !== 0, true);
  const x = play.pl.cr_x[near];
  walk_tick(play);
  assert.equal(play.pl.cr_x[near], x);
});

test('its walk is over when its time to arrive is up: drawn to no one, her record keeps who she drew', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 20, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  game_light_spend(play.g, WINDOW.to - WINDOW.from + CALM_ARRIVE);
  assert.equal(calm_visit(play.g, play.lv, near), 0);
  assert.equal(play.pl.cr_visit_id[near], NO_VISITOR);
  assert.equal(night_calm_of(play.g.night, HER), CW_DRAWN);
});

test('when she bolts before its time is up the day says it was kept off', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 20, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  game_cr_bolt(play.g, play.her, 0);
  assert.equal(calm_visit(play.g, play.lv, near), 0);
  assert.equal(night_calm_of(play.g.night, HER), CW_OFF);
  assert.equal(play.pl.cr_visit_id[near], NO_VISITOR);
});

test('a visitor that is startled by his walking step is not drawn on: the threat comes first', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 15, y: 6, bold: 40 });
  calm_world(play.g, play.lv);
  play.g.x = 14;
  play.g.y = 6;
  creatures_tick(play.g, play.lv, 0, step_of(1, 1));
  assert.notEqual(play.pl.cr_st[near], ST_IDLE);
});

test('a cave has no calm window', () => {
  const play = window_scene();
  const near = wild(play, { id: 50, sp: 2, x: 16, y: 6, bold: 40 });
  play.lv.ground = GROUND_CAVE;
  calm_world(play.g, play.lv);
  assert.equal(play.pl.cr_visit_id[near], NO_VISITOR);
});
