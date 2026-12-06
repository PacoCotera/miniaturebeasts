// Unit tests of rules/takemarks.mjs: where the bolt and the glints stand (the reference's draw of the take marks, :5797-5812).
// Run: node --test src/rules/takemarks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { takemarks_new, takemarks_fill } from './takemarks.mjs';
import { TAKE_BOLT, TAKE_GLINT, TAKE_GLINT_MARK } from '../data/look.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { FEAT_SLAB, GROUND_MEADOW } from '../data/hold.mjs';
import { podw_put, slab_set_left } from '../state/hold.mjs';
import { piece_tuft_add } from '../state/pieces.mjs';
import { game_new, game_set_walked, game_here } from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';

// A place of 9 x 9: a stone with a storm charge (slot 0, at 3, 3), a plain stone (slot 1), a cup (slot 2, at 3, 5, made empty, so no
// mark), an unread strike mark (slot 3, at 6, 3); he stands at (1, 3). `veiled` leaves the veil on.
function field(veiled) {
  const p = place_hand(9, 9);
  const stone = place_hand_piece(p, 0, FEAT_STONE, 0, 3, 3);
  p.fit[0].feat_ch[stone] = 2;
  place_hand_piece(p, 0, FEAT_STONE, 1, 5, 3);
  place_hand_piece(p, 0, FEAT_CUP, 0, 3, 5);
  const mark = place_hand_piece(p, 0, FEAT_MARK, 0, 6, 3);
  p.fit[0].feat_age[mark] = 4;
  const g = game_new();
  g.slot = 5;
  g.x = 1;
  g.y = 3;
  g.trip.turn = 3;
  const lv = level_make(p, Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 1]));
  if (!veiled) lv.veilable.fill(0);
  return { g, lv };
}

const marks = (out) => Array.from(out.bits.subarray(0, out.count));
const spots = (out) => Array.from({ length: out.count }, (_, i) => [out.x[i], out.y[i]]);

test('a charged stone has its bolt and an unread mark its glint at once; the stone\'s glint waits until the place is explored', () => {
  const { g, lv } = field(false);
  const out = takemarks_new();
  takemarks_fill(out, g, lv);
  assert.deepEqual(spots(out), [[3, 3], [6, 3]]);
  assert.deepEqual(marks(out), [TAKE_BOLT, TAKE_GLINT_MARK]);
  game_set_walked(g, 1);
  takemarks_fill(out, g, lv);
  assert.deepEqual(marks(out), [TAKE_BOLT | TAKE_GLINT, TAKE_GLINT_MARK]);
});

test('a stone and a mark under the veil have no bolt and no glint, however explored the place', () => {
  const { g, lv } = field(true);
  game_set_walked(g, 1);
  const out = takemarks_new();
  takemarks_fill(out, g, lv);
  assert.equal(out.count, 0);
});

test('a pod, a tuft and what a slab left have the glint once the place is explored, and not before', () => {
  const p = place_hand(9, 9);
  const slab = place_hand_piece(p, 0, FEAT_SLAB, 0, 4, 6);
  const g = game_new();
  g.slot = 5;
  g.x = 1;
  g.y = 3;
  const lv = level_make(p, Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 1]));
  lv.veilable.fill(0);
  const here = game_here(g);
  podw_put(here.pod, 6, 6, GROUND_MEADOW, 0);
  piece_tuft_add(here.piece, here.fruit, 2, 6);
  slab_set_left(here.slab, slab, 1);
  const out = takemarks_new();
  takemarks_fill(out, g, lv);
  assert.equal(out.count, 0);
  game_set_walked(g, 1);
  takemarks_fill(out, g, lv);
  assert.deepEqual(spots(out), [[4, 6], [6, 6], [2, 6]]);
  assert.deepEqual(marks(out), [TAKE_GLINT, TAKE_GLINT, TAKE_GLINT]);
});
