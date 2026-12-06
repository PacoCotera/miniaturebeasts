// Unit tests of the far-place record (state/far.mjs) and of how it goes through the save: a nibble a stone, a bit a cell, taken up by a
// place when it is first held, and the charge an old record kept for a place not held moved into it at load.
// Run: node --test src/state/far.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import { world_new, world_add } from './world.mjs';
import { far_new, far_ch, far_ch_set, far_cup, far_cup_set, far_has_id, far_hold } from './far.mjs';
import { far_strike_add, far_strike_take } from './far-strike.mjs';
import { load_pieces, write_pieces } from './restore-pieces.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { FEAT_STONE, FEAT_CUP, PK_STONE } from '../data/pieces.mjs';
import { FAR_STONE_IDS, FAR_STRIKE_MAX } from '../data/far.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';

test('a stone keeps a charge of 0 to 3 by its cell and number, and neighbours do not touch', () => {
  const far = far_new();
  assert.equal(far_ch(far, 7, 3), -1);
  far_ch_set(far, 7, 3, 0);
  far_ch_set(far, 7, 4, 3);
  far_ch_set(far, 8, 0, 2);
  assert.deepEqual([far_ch(far, 7, 3), far_ch(far, 7, 4), far_ch(far, 8, 0), far_ch(far, 7, 2)], [0, 3, 2, -1]);
  far_ch_set(far, 7, 3, -1);
  assert.deepEqual([far_ch(far, 7, 3), far_ch(far, 7, 4)], [-1, 3]);
});

test('the last cell and the last number have room, and a number past the room is not one', () => {
  const far = far_new();
  far_ch_set(far, 319, FAR_STONE_IDS - 1, 3);
  assert.equal(far_ch(far, 319, FAR_STONE_IDS - 1), 3);
  assert.equal(far_has_id(FAR_STONE_IDS - 1), true);
  assert.equal(far_has_id(FAR_STONE_IDS), false);
  far_cup_set(far, 319, 1);
  far_cup_set(far, 0, 1);
  assert.deepEqual([far_cup(far, 319), far_cup(far, 0), far_cup(far, 1)], [1, 1, 0]);
  far_cup_set(far, 319, 0);
  assert.equal(far_cup(far, 319), 0);
});

test('a place first held takes the charge and the full cups, and forgets them', () => {
  const far = far_new();
  const p = place_hand(8, 8);
  place_hand_piece(p, 0, FEAT_STONE, 2, 1, 1);
  place_hand_piece(p, 0, FEAT_CUP, 0, 3, 3);
  const lv = level_make(p, Uint8Array.from([0, 1]));
  const g = game_new();
  far_ch_set(far, 40, 2, 3);
  far_cup_set(far, 40, 1);
  far_hold(far, 40, lv, g.place[40].piece);
  assert.deepEqual([g.place[40].piece.ch[0], g.place[40].piece.full[1]], [3, 1]);
  assert.deepEqual([far_ch(far, 40, 2), far_cup(far, 40)], [-1, 0]);
});

test('the record goes through the codec and back, and a held place takes it at load', () => {
  const g = game_new();
  far_ch_set(g.far, 196, 2, 2);
  far_ch_set(g.far, 50, 1, 3);
  far_cup_set(g.far, 196, 1);
  const w = world_new({});
  const rec = save_new();
  write_pieces(rec, g, w);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const p = place_hand(8, 8);
  place_hand_piece(p, 0, FEAT_STONE, 2, 1, 1);
  place_hand_piece(p, 0, FEAT_CUP, 0, 3, 3);
  const h = game_new();
  const held = world_new({});
  world_add(held, 196, level_make(p, Uint8Array.from([0, 1])));
  load_pieces(back.record, h, held);
  assert.deepEqual([h.place[196].piece.ch[0], h.place[196].piece.full[1]], [2, 1]);
  assert.equal(far_ch(h.far, 50, 1), 3, 'a place not held keeps its charge');
  assert.equal(far_ch(h.far, 196, 2), -1);
});

test('the strike draws of places not held go through the save and come out oldest first, a cell at a time', () => {
  const g = game_new();
  far_strike_add(g.far, 60, 3, 4000000000);
  far_strike_add(g.far, 61, 4, 5);
  far_strike_add(g.far, 60, 5, 2147483648);
  const rec = save_new();
  write_pieces(rec, g, world_new({}));
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const p = place_hand(8, 8);
  const h = game_new();
  const held = world_new({});
  world_add(held, 60, level_make(p, Uint8Array.from([0, 1])));
  load_pieces(back.record, h, held);
  assert.equal(h.far.strike_n, 3, 'a load keeps them all: a place is first held by far_hold_cells');
  const taken = { born: 0, draw: 0 };
  assert.deepEqual([far_strike_take(h.far, 60, taken), taken.born, taken.draw], [1, 3, 4000000000], 'the oldest of cell 60');
  assert.deepEqual([far_strike_take(h.far, 60, taken), taken.born, taken.draw], [1, 5, 2147483648]);
  assert.equal(far_strike_take(h.far, 60, taken), 0);
  assert.deepEqual([h.far.strike_n, h.far.strike_cell[0], h.far.strike_born[0], h.far.strike_draw[0]], [1, 61, 4, 5], 'the other waits');
});

test('the record holds 128 draws and no more: the 129th is refused and the record is as it was', () => {
  const far = far_new();
  for (let i = 0; i < FAR_STRIKE_MAX; i++) assert.equal(far_strike_add(far, i % 320, i, i), 1);
  assert.equal(far_strike_add(far, 1, 999, 9), 0);
  assert.deepEqual([far.strike_n, far.strike_born[FAR_STRIKE_MAX - 1]], [FAR_STRIKE_MAX, FAR_STRIKE_MAX - 1]);
});

test('the charge a record kept in a piece entry for a place not held moves into the far-place record', () => {
  const rec = save_new();
  rec.pc_count = 2;
  rec.pc_cell[0] = 77; rec.pc_kind[0] = PK_STONE; rec.pc_n[0] = 4; rec.pc_ch[0] = 3; rec.pc_wt[0] = 9;
  rec.pc_cell[1] = 77; rec.pc_kind[1] = PK_STONE; rec.pc_n[1] = 5; rec.pc_ch[1] = 2;
  const g = game_new();
  load_pieces(rec, g, world_new({}));
  assert.deepEqual([far_ch(g.far, 77, 4), far_ch(g.far, 77, 5)], [3, 2]);
  assert.equal(rec.pc_ch[0], -1);
  const out = save_new();
  out.pc_count = rec.pc_count;
  Object.assign(out, { pc_cell: rec.pc_cell, pc_kind: rec.pc_kind, pc_n: rec.pc_n, pc_ch: rec.pc_ch, pc_wt: rec.pc_wt, pc_ws: rec.pc_ws,
    pc_wseen: rec.pc_wseen, pc_full: rec.pc_full, pc_at: rec.pc_at, pc_took: rec.pc_took, pc_read: rec.pc_read });
  write_pieces(out, g, world_new({}));
  assert.equal(out.pc_count, 1, 'the entry that held only a charge is gone; the one with a turn drawn stays');
  assert.equal(out.pc_wt[0], 9);
  assert.equal(out.fp_ch.some((nibbles) => nibbles !== 0), true, 'and the far-place record is written');
});
