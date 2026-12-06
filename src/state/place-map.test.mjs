// Unit tests of what a place keeps for the map (state/place.mjs, writers in state/game.mjs, restore-map.mjs): each field's one writer, and
// the fields read back from the record as they were written. Run: node --test src/state/place-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_set_out, game_cell_lift, game_set_entered, game_sweep_put } from './game.mjs';
import { game_fruit_known_put, game_trod_put, game_trod_clear } from './game.mjs';
import { load_map, write_map } from './restore-map.mjs';
import { save_new } from '../store/save/record.mjs';
import { SWEEP_ALL } from '../data/map.mjs';

test('a tile lifted, or a place entered, writes the day of it; a tile lifted again does not', () => {
  const g = game_new();
  game_set_out(g, 7, 2);
  assert.equal(g.place[7].seen_day, -1);
  g.days = 4;
  game_cell_lift(g, 7, 3, 5);
  assert.equal(g.place[7].seen_day, 4);
  g.days = 6;
  game_cell_lift(g, 7, 3, 5);
  assert.equal(g.place[7].seen_day, 4);
  game_set_entered(g, 8);
  assert.equal(g.place[8].seen_day, 6);
});

test('a sweep keeps the kinds of tracks, the beat and the charge, and the turn; an empty one clears all three', () => {
  const g = game_new();
  game_sweep_put(g, 9, 0b110, SWEEP_ALL, 12);
  assert.deepEqual([g.place[9].tracks, g.place[9].signs, g.place[9].sweep_turn], [0b110, SWEEP_ALL, 12]);
  game_sweep_put(g, 9, 0, 0, 13);
  assert.deepEqual([g.place[9].tracks, g.place[9].signs, g.place[9].sweep_turn], [0, 0, 0]);
});

test('the trodden line is one bit a tile and a set-out clears every place', () => {
  const g = game_new();
  game_trod_put(g, 3, 5, 2);
  game_trod_put(g, 3, 6, 2);
  game_trod_put(g, 4, 0, 31);
  assert.equal(g.place[3].trod[2], 0b1100000);
  assert.equal(g.place[4].trod[31] >>> 0, 1);
  game_trod_clear(g);
  assert.ok(g.place.every((place) => place.trod.every((row) => row === 0)));
});

test('the fields of the map go into the record and back', () => {
  const g = game_new();
  game_sweep_put(g, 9, 0b110, SWEEP_ALL, 12);
  game_fruit_known_put(g, 9, 5);
  game_trod_put(g, 9, 31, 31);
  g.place[9].seen_day = 3;
  const rec = save_new();
  write_map(rec, g);
  assert.deepEqual([rec.pl_tracks[9], rec.pl_signs[9], rec.pl_tracks_turn[9], rec.pl_fruit[9]], [0b110, SWEEP_ALL, 12, 5]);
  assert.deepEqual([rec.pl_seen_day[9], rec.pl_seen_day[10]], [3, -1]);
  const back = game_new();
  load_map(rec, back);
  assert.deepEqual(back.place[9].trod, g.place[9].trod);
  assert.deepEqual([back.place[9].tracks, back.place[9].signs, back.place[9].sweep_turn, back.place[9].fruit_known, back.place[9].seen_day], [0b110, SWEEP_ALL, 12, 5, 3]);
});
