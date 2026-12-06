// Unit tests of the queries the map's marks ask of what the game keeps (state/map-known.mjs): a sighting and whether it is of today, fruit
// known and a tile trodden. Run: node --test src/state/map-known.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_fruit_known_put, game_trod_put, game_cell_lift, game_set_entered } from './game.mjs';
import { her_seen_put, her_seen_clear, her_keep_put, her_keep_place } from './her.mjs';
import { podw_put_her } from './hold.mjs';
import { HOW_NIGHT, NO_LOIKA } from '../data/night.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { HINT_BED } from '../data/diet.mjs';
import {
  known_sighting_tile, known_sighting_today, known_sighting_kind, known_fruit, known_trodden, known_place_seen,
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
  g.roster.count = 2;
  g.roster.id[0] = 12; g.roster.sp[0] = 2;
  g.roster.id[1] = 87; g.roster.sp[1] = 5;
  assert.equal(known_sighting_kind(g, 87), 5);
  assert.equal(known_sighting_kind(g, 88), 0);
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

test('a bed is marked in the place her page keeps it in, seen there or not, until she is a pod', () => {
  const g = game_new();
  assert.equal(known_bed(g, 6, 12), 0, 'her page holds no bed');
  her_keep_put(g.her, 12, PART_NIGHT, 7 * 256 + 2, HINT_BED);
  assert.equal(known_bed(g, 6, 12), 0, 'the haunt has no place yet');
  her_keep_place(g.her, 12, 6);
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
