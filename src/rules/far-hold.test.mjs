// Unit tests of rules/far-hold.mjs: a place that is added to the world takes what the far-place record kept for it; one not held does not.
// Run: node --test src/rules/far-hold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { far_hold_cells } from './far-hold.mjs';
import { game_new, game_place } from '../state/game.mjs';
import { far_ch, far_ch_set, far_cup, far_cup_set } from '../state/far.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';

function held_world(cell) {
  const p = place_hand(8, 8);
  place_hand_piece(p, 0, FEAT_STONE, 3, 1, 1);
  place_hand_piece(p, 0, FEAT_CUP, 0, 4, 4);
  const w = world_new({});
  world_add(w, cell, level_make(p, Uint8Array.from([0, 1])));
  return w;
}

test('a place added to the world takes its charge and its full cups, and the record forgets them', () => {
  const g = game_new();
  far_ch_set(g.far, 60, 3, 2);
  far_cup_set(g.far, 60, 1);
  far_hold_cells(g, held_world(60), [60]);
  const piece = game_place(g, 60).piece;
  assert.deepEqual([piece.ch[0], piece.full[1]], [2, 1]);
  assert.deepEqual([far_ch(g.far, 60, 3), far_cup(g.far, 60)], [-1, 0]);
});

test('a cell the world does not hold keeps what the record has for it', () => {
  const g = game_new();
  far_ch_set(g.far, 61, 3, 3);
  far_cup_set(g.far, 61, 1);
  far_hold_cells(g, held_world(60), [61]);
  assert.deepEqual([far_ch(g.far, 61, 3), far_cup(g.far, 61)], [3, 1]);
});
