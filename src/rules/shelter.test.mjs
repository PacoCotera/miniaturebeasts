// Unit tests of what rain does to a creature (rules/shelter.mjs): it runs for cover, huddles, and a wet one curls; after the rain
// all of them are idle and dry again, but one that airs stays wet until she has aired (rules/air.mjs). 
// Kinds used: Untuva (row 2: dries at once), Loika (row 0: keeps a routine), Tuikis (row 1: curls) and Tuliko (row 19: airs).
// The place is open ground 20 x 11 with cover on its right edge tile column 18. Run: node --test src/rules/shelter.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures_tick } from './creatures.mjs';
import { scene, wild, step_of, GAIT_CREEP, GAIT_WALK } from './wild-scene.test.mjs';
import { ST_IDLE, ST_SHELTER, ST_HUDDLE, ST_SHAKE, ST_CURL, ST_FLEE, ST_WATCH, ST_ALERT, ST_APPROACH, ST_SEEK, ST_EAT,
  TILE_KEY, CURL_DONE } from '../data/creatures.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { weather_band_set } from '../state/weather.mjs';

const LOIKA = 0;
const TULIKO = 19;
const TUIKIS = 1;
const UNTUVA = 2;
const COVER_X = 18;
const OPEN_ROW = 5;

// A place with a creature of kind `sp` at (x, OPEN_ROW) and cover along column COVER_X; it rains over the place when `rain` is 1.
function weather(sp, x, rain) {
  const play = scene(20, 11);
  for (let y = 0; y < 11; y++) play.lv.grid.shelter[y * 20 + COVER_X] = 1;
  const i = wild(play, { id: 40, sp, x, y: OPEN_ROW });
  if (rain === 1) weather_band_set(play.g.weather, (play.g.cell % MAP_W) - 1, 1, 0);
  play.g.roster.count = 1;
  play.g.roster.id[0] = 40;
  return { ...play, i };
}

function wait(play, times = 1) {
  for (let k = 0; k < times; k++) creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_CREEP, { waiting: 1 }));
}

test('in rain a creature out of cover is wet and runs for shelter', () => {
  const play = weather(UNTUVA, 10, 1);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_SHELTER);
  assert.equal(play.pl.cr_wet[play.i], 1);
});

test('it comes under cover a step at a time and huddles there', () => {
  const play = weather(UNTUVA, 14, 1);
  wait(play, 8);
  assert.equal(play.pl.cr_st[play.i], ST_HUDDLE);
  assert.equal(play.pl.cr_x[play.i], COVER_X);
});

test('a creature that flees in the rain goes on fleeing', () => {
  const play = weather(UNTUVA, 10, 1);
  play.pl.cr_st[play.i] = ST_FLEE;
  play.pl.cr_t[play.i] = 3;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_FLEE);
});

test('a Loika is wet in the rain wherever she keeps and does not run for shelter', () => {
  const play = weather(LOIKA, 10, 1);
  wait(play);
  assert.equal(play.pl.cr_wet[play.i], 1);
  assert.notEqual(play.pl.cr_st[play.i], ST_SHELTER);
});

test('a wet Tuikis under cover curls up, and after three actions of it a ready one sheds, once', () => {
  const play = weather(TUIKIS, COVER_X, 1);
  play.pl.cr_wet[play.i] = 1;
  play.pl.cr_ready[play.i] = 1;
  wait(play, 2);
  assert.equal(play.pl.cr_st[play.i], ST_CURL);
  assert.equal(play.pl.piece.tuft_n, 0);
  wait(play);
  assert.equal(play.pl.piece.tuft_n, 1);
  assert.equal(play.pl.cr_curl[play.i], CURL_DONE);
  assert.equal(play.pl.cr_storm, 1 << TUIKIS);
});

test('when the rain stops a huddling or curled creature is idle again and a wet one that does not air is dry', () => {
  const play = weather(UNTUVA, COVER_X, 0);
  play.pl.cr_st[play.i] = ST_HUDDLE;
  play.pl.cr_wet[play.i] = 1;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.cr_wet[play.i], 0);
  const curled = weather(TUIKIS, COVER_X, 0);
  curled.pl.cr_st[curled.i] = ST_CURL;
  curled.pl.cr_curl[curled.i] = 2;
  wait(curled);
  assert.equal(curled.pl.cr_st[curled.i], ST_IDLE);
  assert.equal(curled.pl.cr_curl[curled.i], 0);
});

test('after the rain a wet one of a kind that airs stays wet for her airing (rules/air.mjs) and is idle: no one-action shake', () => {
  const play = weather(TULIKO, 10, 0);
  play.pl.cr_wet[play.i] = 1;
  play.pl.cr_st[play.i] = ST_HUDDLE;
  wait(play);
  assert.equal(play.pl.cr_wet[play.i], 1);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
});

test('a creature under cover in the rain huddles when it is idle', () => {
  const play = weather(UNTUVA, COVER_X, 1);
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_HUDDLE);
});

const AZKON = 6;

// An Azkon at (10, OPEN_ROW) with a Tuikis beside her, in rain.
function pair(rain) {
  const play = weather(AZKON, 10, rain);
  const tuikis = wild(play, { id: 41, sp: TUIKIS, x: 11, y: OPEN_ROW });
  play.g.roster.count = 2;
  play.g.roster.id[1] = 41;
  return { ...play, tuikis };
}

test('in rain an Azkon out of cover keeps her tile for 20 actions as a Tuikis beside her runs; dry again she wanders', () => {
  const play = pair(1);
  for (let k = 0; k < 20; k++) {
    wait(play);
    assert.deepEqual([play.pl.cr_x[play.i], play.pl.cr_y[play.i], play.pl.cr_st[play.i]], [10, OPEN_ROW, ST_HUDDLE], 'action ' + k);
  }
  assert.equal(play.pl.cr_wet[play.i], 1);
  assert.equal(play.pl.cr_x[play.tuikis] !== 11, true, 'the Tuikis ran');
  play.g.weather.band_on = 0;
  wait(play);
  assert.equal(play.pl.cr_st[play.i], ST_IDLE);
  assert.equal(play.pl.cr_wet[play.i], 0);
  const seen = new Set();
  for (let k = 0; k < 60; k++) { wait(play); seen.add(play.pl.cr_x[play.i] * 100 + play.pl.cr_y[play.i]); }
  assert.equal(seen.size > 1, true, 'she wanders again');
});

test('an Azkon watching, alert or coming to a fruit when the rain starts plants herself; one eating goes on with her meal', () => {
  for (const st of [ST_WATCH, ST_ALERT, ST_APPROACH, ST_SEEK]) {
    const play = weather(AZKON, 10, 1);
    play.pl.cr_st[play.i] = st;
    wait(play);
    assert.deepEqual([play.pl.cr_x[play.i], play.pl.cr_st[play.i]], [10, ST_HUDDLE], 'state ' + st);
  }
  const eating = weather(AZKON, 10, 1);
  eating.pl.cr_st[eating.i] = ST_EAT;
  wait(eating);
  assert.notEqual(eating.pl.cr_st[eating.i], ST_HUDDLE, 'her meal is not cut short for the rain');
});

test('a strike beside a planted Azkon in the rain leaves her on her tile', () => {
  const play = weather(AZKON, 10, 1);
  wait(play);
  creatures_tick(play.g, play.lv, 0, step_of(0, GAIT_WALK, { strike: OPEN_ROW * TILE_KEY + 11, waiting: 1 }));
  assert.deepEqual([play.pl.cr_x[play.i], play.pl.cr_y[play.i]], [10, OPEN_ROW]);
});
