// Unit tests of when a Wickle's sway is still to come (wickle-day.mjs): the part of day, the air, one a day in a place, and her grass.
// Run: node --test src/rules/wickle-day.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { scene_of, wild } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { PART_FROM, PART_MIDDAY, PART_AFTERNOON, PART_DUSK } from '../data/day.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { SWAY_DAY_BIT } from '../data/habit.mjs';
import { night_met_add, night_sleep_of } from '../state/night.mjs';
import { weather_band_set } from '../state/weather.mjs';
import { sway_to_come, sway_mark } from './wickle-day.mjs';
import { round_grass_is_tall } from './round.mjs';

const WICKLE = 16;
const NAME = (WICKLE << 8) | 1;
const CLUMP_SPRITE = 140;   // a tall clump (data/round.mjs WICKLE_CLUMP_SPRITES)
const FLOWER_SPRITE = 100;

// A 24 x 14 place of open ground with one decal (sprite, x, y) and `n` named Wickles (ids 61 on) standing in it at midday.
function day(sprite, n = 1) {
  const p = place_hand(24, 14);
  p.clear.fill(1);
  p.decal_n = 1;
  p.decal_x = Int16Array.from([(8 + APRON) * TILE]);
  p.decal_y = Int16Array.from([(9 + APRON) * TILE]);
  p.decal_kind = Uint8Array.from([sprite]);
  const s = scene_of(p);
  s.g.roster.count = n;
  const cr = [];
  for (let k = 0; k < n; k++) {
    s.g.roster.id[k] = 61 + k;
    night_met_add(s.g.night, 61 + k, NAME + k);
    cr.push(wild(s, { id: 61 + k, sp: WICKLE, x: 8 + k, y: 9 }));
  }
  s.g.spent = PART_FROM[PART_MIDDAY] + 20;
  return { ...s, cr };
}
const to_come = (s) => s.cr.map((i) => sway_to_come(s.g, s.lv, i));

test('a named Wickle has her sway to come at midday and in the afternoon, not at dusk, and not in rain', () => {
  const s = day(CLUMP_SPRITE);
  assert.deepEqual(to_come(s), [1]);
  s.g.spent = PART_FROM[PART_AFTERNOON] + 20;
  assert.deepEqual(to_come(s), [1]);
  s.g.spent = PART_FROM[PART_DUSK] + 20;
  assert.deepEqual(to_come(s), [0]);
  s.g.spent = PART_FROM[PART_MIDDAY] + 20;
  weather_band_set(s.g.weather, (s.g.cell % MAP_W) - 1, 1, 0);
  assert.deepEqual(to_come(s), [0]);
});

test('one sway a day in a place: when any Wickle of it has had hers, no other has hers to come', () => {
  const s = day(CLUMP_SPRITE, 2);
  assert.deepEqual(to_come(s), [1, 1]);
  sway_mark(s.g, s.cr[0]);
  assert.equal(night_sleep_of(s.g.night, 61) & SWAY_DAY_BIT, SWAY_DAY_BIT);
  assert.deepEqual(to_come(s), [0, 0]);
});

test('her sway is to come only where her grass for the day is tall grass: a flower is none', () => {
  const tall = day(CLUMP_SPRITE), flower = day(FLOWER_SPRITE);
  assert.deepEqual([round_grass_is_tall(tall.lv, 61), round_grass_is_tall(flower.lv, 61)], [1, 0]);
  assert.deepEqual([to_come(tall), to_come(flower)], [[1], [0]]);
});
