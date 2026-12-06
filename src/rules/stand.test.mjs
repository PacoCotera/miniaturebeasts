// Unit tests of rules/stand.mjs: what stands on a tile as one set of bits (a bush, a Loika seen or hiding, the explorer, a pod, a slab, what a slab left) and which ground is stood on.
// Run: node --test src/rules/stand.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stand_on, stand_ground, stand_loika_out, STAND_PIECE, STAND_LOIKA, STAND_LOIKA_OUT, STAND_PAWN, STAND_POD, STAND_SLAB, STAND_LEFT } from './stand.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { podw_put, slab_move, slab_set_left } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_SLAB, FEAT_SLAB, UNDER_MAT } from '../data/hold.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from({ length: 32 }, (_, k) => (k === 1 ? 1 : 0));
const STEP = 12;   // a tile kind nobody stands on
function field() {
  const w = 8;
  const h = 8;
  const p = place_hand(w, h);
  p.tiles[1 * w + 1] = 1;
  p.tiles[2 * w + 2] = STEP;
  p.fit[0].feat_under[place_hand_piece(p, 0, FEAT_SLAB, 0, 4, 4)] = UNDER_MAT;
  place_hand_piece(p, 0, FEAT_BUSH, 0, 6, 6);
  return level_make(p, blocked);
}

test('stand_on: nothing on an empty tile, a bush, the explorer, a pod and a slab each their bit', () => {
  const lv = field();
  const g = game_new();
  game_set_pos(g, 3, 3);
  assert.equal(stand_on(g, lv, 5, 5, -1), 0);
  assert.equal(stand_on(g, lv, 6, 6, -1), STAND_PIECE);
  assert.equal(stand_on(g, lv, 3, 3, -1), STAND_PAWN);
  podw_put(game_here(g).pod, 2, 5, 0, HOW_SLAB);
  assert.equal(stand_on(g, lv, 2, 5, -1), STAND_POD);
  assert.equal(stand_on(g, lv, 4, 4, -1), STAND_SLAB);
});

test('stand_on: a pushed slab is on its new tile, what it left on the old one', () => {
  const lv = field();
  const g = game_new();
  game_set_pos(g, 0, 0);
  slab_move(game_here(g).slab, 0, 4, 3);
  slab_set_left(game_here(g).slab, 0, 1);
  assert.equal(stand_on(g, lv, 4, 3, -1), STAND_SLAB);
  assert.equal(stand_on(g, lv, 4, 4, -1), STAND_LEFT);
});

test('stand_on: a Loika is seen or hiding, and the one that asks does not count', () => {
  const lv = field();
  const g = game_new();
  game_set_pos(g, 0, 0);
  const a = game_cr_add(g, cr_spec({ id: 7, x: 5, y: 2 }));
  const b = game_cr_add(g, cr_spec({ id: 8, x: 5, y: 3 }));
  game_here(g).cr_hide[b] = 1;
  assert.equal(stand_on(g, lv, 5, 2, -1), STAND_LOIKA | STAND_LOIKA_OUT);
  assert.equal(stand_on(g, lv, 5, 3, -1), STAND_LOIKA);
  assert.equal(stand_on(g, lv, 5, 2, a), 0);
  assert.ok(stand_loika_out(g, 5, 2));
  assert.ok(!stand_loika_out(g, 5, 3));
});

test('stand_ground: on the grid, walking, and not a kind nobody stands on', () => {
  const lv = field();
  assert.equal(stand_ground(lv, 5, 5), 1);
  assert.equal(stand_ground(lv, 1, 1), 0);
  assert.equal(stand_ground(lv, 2, 2), 0);
  assert.equal(stand_ground(lv, -1, 0), 0);
  assert.equal(stand_ground(lv, 8, 0), 0);
});
