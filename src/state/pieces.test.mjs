// The place's stones, cups, marks and tufts: the level's lists hold them after the bushes and slabs, the record keeps their state by the list's place and follows them by kind and id through a refit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FEAT_BUSH, FEAT_MAX } from '../data/walk.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_HOLE, PIECE_FRESH_MAX, PIECE_TUFT_MAX, TURN_NONE } from '../data/pieces.mjs';
import { place_hand, place_hand_piece, place_hand_fit } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { level_fit_put, level_piece_at, level_mark_add } from './level.mjs';
import { place_new } from './place.mjs';
import { fruit_new } from './fruit.mjs';
import {
  piece_new, piece_set_ch, piece_set_read, piece_set_took, piece_fresh_add, piece_tuft_add, piece_tuft_remove, piece_warm_add, piece_warm_clear,
} from './pieces.mjs';

const W = 8;
const H = 8;
// In the order the game's lists hold them: the bush and the slab, then the stones, the cup and the cave's piece.
const FEATS = [
  { kind: FEAT_BUSH, id: 0, x: 2, y: 2 }, { kind: FEAT_SLAB, id: 0, x: 4, y: 4 }, { kind: FEAT_STONE, id: 0, x: 1, y: 1, ch: 2 },
  { kind: FEAT_CUP, id: 0, x: 3, y: 3, full: 1, hollow: 1 }, { kind: FEAT_HOLE, id: 0, x: 5, y: 5 }, { kind: FEAT_STONE, id: 1, x: 6, y: 6, ch: 0 },
];
const OTHER = [{ kind: FEAT_BUSH, id: 0, x: 2, y: 2 }, { kind: FEAT_STONE, id: 1, x: 7, y: 7, ch: 0 }];

function piece_put(p, fit, f) {
  const e = p.fit[fit];
  const s = place_hand_piece(p, fit, f.kind, f.id, f.x, f.y);
  if (f.ch !== undefined) e.feat_ch[s] = f.ch;
  if (f.full !== undefined) e.feat_full[s] = f.full;
  if (f.hollow !== undefined) e.feat_hollow[s] = f.hollow;
}

function make_level() {
  const p = place_hand(W, H);
  for (const f of FEATS) piece_put(p, 0, f);
  const mark = place_hand_piece(p, 0, FEAT_MARK, 0, 0, 7);
  p.fit[0].feat_age[mark] = 2;
  p.fit[0].feat_glass[mark] = 1;
  const other = place_hand_fit(p);
  for (const f of OTHER) piece_put(p, other, f);
  p.fit_by[1] = other;
  return level_make(p, Uint8Array.from([0, 1]));
}

test('the level holds bushes and slabs first, then stones, cups and the cave\'s, then the strike marks, each as it was made', () => {
  const lv = make_level();
  assert.equal(lv.feat_n, 7);
  assert.deepEqual(Array.from(lv.feat_kind.slice(0, 7)), [FEAT_BUSH, FEAT_SLAB, FEAT_STONE, FEAT_CUP, FEAT_HOLE, FEAT_STONE, FEAT_MARK]);
  assert.equal(lv.feat_ch[2], 2);
  assert.equal(lv.feat_full[3], 1);
  assert.equal(lv.feat_hollow[3], 1);
  assert.equal(lv.feat_age[6], 2);
  assert.equal(lv.feat_glass[6], 1);
  assert.equal(lv.feat_fresh[6], 0);
  assert.ok(lv.feat_n <= FEAT_MAX);
});

test('the tile of a stone, a cup or the cave\'s piece is found; a mark only when asked for', () => {
  const lv = make_level();
  assert.equal(level_piece_at(lv, 1, 1, 0), 2);
  assert.equal(level_piece_at(lv, 3, 3, 0), 3);
  assert.equal(level_piece_at(lv, 5, 5, 0), 4);
  assert.equal(level_piece_at(lv, 0, 7, 0), -1);
  assert.equal(level_piece_at(lv, 0, 7, 1), 6);
  assert.equal(level_piece_at(lv, 2, 2, 1), -1);   // a bush is not one of them
});

test('a refit carries a stone\'s and a mark\'s state by kind and id, and a fresh mark comes with it', () => {
  const lv = make_level();
  const pl = place_new();
  piece_set_ch(pl.piece, 5, 1);     // k1, the stone that is in both fits
  piece_set_ch(pl.piece, 2, 2);     // k0: the other fit has none
  piece_set_took(pl.piece, 6, 3);   // m0: the other fit has no baked mark
  piece_set_read(pl.piece, 6, 9);
  const at = piece_fresh_add(pl.piece, 4, 0, 12);
  assert.equal(at, 0);
  assert.equal(level_mark_add(lv, at, 4, 0), 7);
  piece_set_took(pl.piece, 7, 2);
  piece_set_read(pl.piece, 7, 14);
  level_fit_put(lv, pl, 1, 0);   // the other fit: no slab, no cup, no cave piece, one stone (k1, moved), no baked mark
  assert.deepEqual(Array.from(lv.feat_kind.slice(0, lv.feat_n)), [FEAT_BUSH, FEAT_STONE, FEAT_MARK]);
  assert.equal(lv.feat_x[1], 7);
  assert.equal(pl.piece.ch[1], 1);        // k1's charge went with it
  assert.equal(lv.feat_fresh[2], 1);      // the fresh mark was put back from the place's list
  assert.equal(pl.piece.took[2], 2);      // and its state with it
  assert.equal(pl.piece.read[2], 14);
  assert.equal(pl.piece.read[3], TURN_NONE);
});

test('a place holds so many fresh marks and tufts, and each goes by its writer', () => {
  const p = piece_new();
  for (let i = 0; i < PIECE_FRESH_MAX; i++) assert.equal(piece_fresh_add(p, i, 0, i), i);
  assert.equal(piece_fresh_add(p, 9, 9, 9), -1);
  assert.equal(p.fresh_n, PIECE_FRESH_MAX);
  const f = fruit_new();
  f.next = 40;
  for (let i = 0; i < PIECE_TUFT_MAX; i++) assert.equal(piece_tuft_add(p, f, i, 1), 1);
  assert.equal(piece_tuft_add(p, f, 9, 9), 0);
  assert.equal(f.next, 40 + PIECE_TUFT_MAX);   // the tufts share the fruit's ids
  assert.equal(p.tuft_id[1], 41);
  piece_tuft_remove(p, 0);
  assert.equal(p.tuft_n, PIECE_TUFT_MAX - 1);
  assert.equal(p.tuft_id[0], 41);
  assert.equal(p.tuft_id[PIECE_TUFT_MAX - 1], 0);
  piece_warm_add(p, 3);
  assert.equal(p.warm_n, 1);
  piece_warm_clear(p);
  assert.equal(p.warm_n, 0);
});

test('a new record has nothing drawn, warmed, seen, emptied or read', () => {
  const p = piece_new();
  assert.equal(p.ch[0], -1);
  assert.equal(p.full[0], -1);
  assert.equal(p.wt[0], TURN_NONE);
  assert.equal(p.read[0], TURN_NONE);
  assert.equal(p.took[0], 0);
});
