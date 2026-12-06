// Unit tests of the queries the map's marks ask of what the game keeps (state/map-known.mjs): a sighting and whether it is of today, tracks
// shown, fruit known and a tile trodden. Run: node --test src/state/map-known.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_tracks_put, game_fruit_known_put, game_trod_put, game_cell_lift, game_set_entered } from './game.mjs';
import { her_seen_put, her_seen_clear, her_keep_put } from './her.mjs';
import { podw_put_her } from './hold.mjs';
import { night_fed_add } from './night.mjs';
import { HOW_NIGHT, NO_LOIKA } from '../data/night.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { HINT_BED } from '../data/diet.mjs';
import { dock_known_add } from './dock.mjs';
import { weather_bank_set, weather_in_bank } from './weather.mjs';
import {
  known_sighting_tile, known_sighting_today, known_sighting_kind, known_tracks_shown, known_fruit, known_trodden, known_place_seen,
  known_place_today, known_place_trodden, known_pod, known_bed, known_bed_tile,
} from './map-known.mjs';

test('a sighting has its tile, and is of today only on the turn it was made', () => {
  const g = game_new();
  assert.deepEqual([known_sighting_tile(g, 87), known_sighting_today(g, 87)], [-1, 0]);
  g.days = 5;
  her_seen_put(g.her, 87, 100, 5, 9 * 256 + 3);
  assert.deepEqual([known_sighting_tile(g, 87), known_sighting_today(g, 87)], [9 * 256 + 3, 1]);
  g.days = 6;
  assert.equal(known_sighting_today(g, 87), 0, 'a sighting of an earlier day');
  her_seen_clear(g.her, 87);
  assert.deepEqual([known_sighting_tile(g, 87), known_sighting_today(g, 87)], [-1, 0]);
});

test('a sighting\'s kind is the realm list\'s, the first kind of the table when the list has no such creature', () => {
  const g = game_new();
  assert.equal(known_sighting_kind(g, 87), 0, 'a game with no list');
  g.roster.n = 2;
  g.roster.id[0] = 12; g.roster.sp[0] = 2;
  g.roster.id[1] = 87; g.roster.sp[1] = 5;
  assert.equal(known_sighting_kind(g, 87), 5);
  assert.equal(known_sighting_kind(g, 88), 0);
});

test('tracks are shown while the reading is this turn\'s or the last, a kind is not known and the place is not explored', () => {
  const g = game_new();
  g.days = 10;
  game_tracks_put(g, 4, 0b110, 10);
  assert.equal(known_tracks_shown(g, 4), 1);
  g.days = 11;
  assert.equal(known_tracks_shown(g, 4), 1, 'the turn before');
  g.days = 12;
  assert.equal(known_tracks_shown(g, 4), 0, 'two turns old');
  g.days = 11;
  dock_known_add(g.dock, 1);
  assert.equal(known_tracks_shown(g, 4), 1, 'one kind is still not known');
  dock_known_add(g.dock, 2);
  assert.equal(known_tracks_shown(g, 4), 0, 'every kind is known');
  game_tracks_put(g, 5, 0b1, 11);
  g.place[5].walked = 1;
  assert.equal(known_tracks_shown(g, 5), 0, 'an explored place');
  assert.equal(known_tracks_shown(g, 6), 0, 'no reading');
});

test('tracks in a cell inside the fog bank are not shown, and are again once the bank is not there', () => {
  const g = game_new();
  g.days = 3;
  game_tracks_put(g, 100, 0b1, 3);
  assert.equal(known_tracks_shown(g, 100), 1);
  weather_bank_set(g.weather, { x: 4.5, y: 6.5, dx: 0, dy: 0, at: 0 });   // cell 100 is column 4, row 6 of the map
  assert.equal(weather_in_bank(g.weather, g.acts, 100), 1, 'the bank is on that cell');
  assert.equal(known_tracks_shown(g, 100), 0);
});

test('fruit known and a tile trodden answer from the place', () => {
  const g = game_new();
  game_fruit_known_put(g, 3, 4);
  game_trod_put(g, 3, 7, 2);
  assert.equal(known_fruit(g, 3), 4);
  assert.equal(known_fruit(g, 2), 0);
  assert.deepEqual([known_trodden(g, 3, 7, 2), known_trodden(g, 3, 6, 2), known_trodden(g, 3, 7, 3)], [1, 0, 0]);
});

test('a place is seen once he has been in it or lifted a tile of it, and last seen today on the turn that happened', () => {
  const g = game_new();
  g.days = 4;
  assert.deepEqual([known_place_seen(g, 7), known_place_today(g, 7)], [0, 0]);
  game_cell_lift(g, 7, 3, 3);
  assert.deepEqual([known_place_seen(g, 7), known_place_today(g, 7)], [1, 1]);
  g.days = 5;
  assert.equal(known_place_today(g, 7), 0, 'an earlier day');
  game_set_entered(g, 8);
  assert.equal(known_place_seen(g, 8), 1, 'in it with no tile lifted');
});

test('a Loika\'s pod is known on an unseen tile; a plain pod only once its tile is seen (issue 202)', () => {
  const g = game_new();
  podw_put_her(g.place[6].pod, 3, 4, { ground: 0, how: HOW_NIGHT, loika: 12, bx: 3, by: 4 });
  podw_put_her(g.place[6].pod, 5, 4, { ground: 0, how: 0, loika: NO_LOIKA, bx: 0, by: 0 });
  assert.deepEqual([known_pod(g, 6, 0), known_pod(g, 6, 1)], [1, 0]);
  game_cell_lift(g, 6, 5, 4);
  assert.equal(known_pod(g, 6, 1), 1);
});

test('a bed is marked from the day she was fed until she is a pod, in the place she was seen in, once her page holds it', () => {
  const g = game_new();
  assert.equal(known_bed(g, 6, 12), 0, 'not fed');
  night_fed_add(g.night, 12);
  her_seen_put(g.her, 12, 6, 0, 0);
  assert.equal(known_bed(g, 6, 12), 0, 'her page holds no bed');
  her_keep_put(g.her, 12, PART_NIGHT, 7 * 256 + 2, HINT_BED);
  assert.deepEqual([known_bed(g, 6, 12), known_bed(g, 7, 12), known_bed_tile(g, 12)], [1, 0, 7 * 256 + 2]);
  podw_put_her(g.place[6].pod, 2, 7, { ground: 0, how: HOW_NIGHT, loika: 12, bx: 2, by: 7 });
  assert.equal(known_bed(g, 6, 12), 0, 'her pod stands in its place');
});

test('the trodden line crosses a place once he has stepped on a tile of it', () => {
  const g = game_new();
  assert.equal(known_place_trodden(g, 2), 0);
  game_trod_put(g, 2, 5, 9);
  assert.equal(known_place_trodden(g, 2), 1);
  assert.equal(known_place_trodden(g, 3), 0);
});
