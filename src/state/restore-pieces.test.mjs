// Unit test of the stones, cups, marks and tufts in the save: the state of a place's pieces goes through the codec and back by cell, kind and number; a record of format 8 reads with none; the converter carries
// the old save's state, its fresh marks, its tufts and its warm stones.
// Run: node --test src/state/restore-pieces.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import { world_new, world_add } from './world.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { level_mark_add } from './level.mjs';
import { piece_set_ch, piece_set_wt, piece_set_ws, piece_set_wseen, piece_set_full, piece_set_at, piece_set_took, piece_set_read, piece_fresh_add, piece_tuft_add, piece_warm_add } from './pieces.mjs';
import { load_pieces, write_pieces } from './restore-pieces.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { save_convert } from '../convert/convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';

const CELL = 196;
const FEATS = [
  { kind: FEAT_BUSH, id: 0, x: 2, y: 2 }, { kind: FEAT_STONE, id: 0, x: 1, y: 1, ch: 2 }, { kind: FEAT_STONE, id: 3, x: 6, y: 6, ch: 0 }, { kind: FEAT_CUP, id: 2, x: 3, y: 3, full: 1 },
];

function make_world() {
  const p = place_hand(8, 8);
  for (const f of FEATS) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.ch !== undefined) p.fit[0].feat_ch[s] = f.ch;
    if (f.full !== undefined) p.fit[0].feat_full[s] = f.full;
  }
  p.fit[0].feat_age[place_hand_piece(p, 0, FEAT_MARK, 0, 0, 7)] = 1;
  const lv = level_make(p, Uint8Array.from([0, 1]));
  const w = world_new({});
  world_add(w, CELL, lv);
  return { w, lv };
}

function dirty(g, lv) {
  const p = g.place[CELL].piece;
  piece_set_ch(p, 2, 1);        // k3: 1 of its charge left
  piece_set_wt(p, 2, 7);
  piece_set_ws(p, 2, 6);
  piece_set_wseen(p, 2, 5);
  piece_set_full(p, 3, 0);      // u2 emptied
  piece_set_at(p, 3, 31);
  piece_set_took(p, 4, 2);      // m0: part read
  piece_set_read(p, 4, 8);
  const at = piece_fresh_add(p, 4, 0, 12);
  const s = level_mark_add(lv, at, 4, 0);
  piece_set_took(p, s, 3);
  piece_tuft_add(p, g.place[CELL].fruit, 5, 5);
  piece_warm_add(p, 0);
}

test('the state of a place\'s pieces goes through the codec and back, each to the piece of its kind and number', () => {
  const a = make_world();
  const g = game_new();
  dirty(g, a.lv);
  const rec = save_new();
  write_pieces(rec, g, a.w);
  assert.equal(rec.pc_count, 4);   // k3, u2, m0 and the fresh mark; k0 and the tuft's tile have no state to keep
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const b = make_world();
  const h = game_new();
  load_pieces(back.record, h, b.w);
  const p = h.place[CELL].piece;
  assert.deepEqual([p.ch[2], p.wt[2], p.ws[2], p.wseen[2]], [1, 7, 6, 5]);
  assert.deepEqual([p.full[3], p.at[3]], [0, 31]);
  assert.deepEqual([p.took[4], p.read[4]], [2, 8]);
  assert.equal(b.lv.feat_n, 6);
  assert.equal(b.lv.feat_fresh[5], 1);
  assert.equal(p.took[5], 3);
  assert.deepEqual([p.tuft_n, p.tuft_x[0], p.tuft_y[0], p.warm_n, p.warm_id[0]], [1, 5, 5, 1, 0]);
  assert.deepEqual([p.ch[1], p.read[1]], [-1, -1]);   // k0 was never touched
});

test('what is written again is the same bytes, and a place the game does not hold keeps its entries', () => {
  const a = make_world();
  const g = game_new();
  dirty(g, a.lv);
  const rec = save_new();
  write_pieces(rec, g, a.w);
  const text = codec_write(rec);
  write_pieces(rec, g, a.w);
  assert.equal(codec_write(rec), text);
  const other = world_new({});
  const g2 = game_new();
  write_pieces(rec, g2, other);   // a world with no places: everything stays
  assert.equal(codec_write(rec), text);
});

test('a record of format 8 reads with nothing kept of the pieces', () => {
  const text = JSON.stringify({ ...JSON.parse(codec_write(save_new())), format: 8 });
  const back = codec_read(text);
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.pc_count, back.record.pf_count, back.record.tf_count, back.record.wm_count], [0, 0, 0, 0]);
});

test('the converter carries the old save\'s pieces, the fresh marks, the tufts and the warm stones, and no longer lists them as dropped', () => {
  const old = fix_v10_afoot();
  old.regions[0].map.cells['100'] = {
    b3: { bare: 1 }, k5: { ch: 2, wt: 4, ws: 3, wseen: 2 }, u2: { full: false, at: 9 }, m0: { took: 2, read: 6 }, sf12: { x: 4, y: 5, born: 12, fresh: 1, took: 1 },
  };
  old.exp.warm = ['100:k5', '101:k2'];
  old.exp.live['100'].tf = [{ id: 7, x: 2, y: 3 }];
  const r = save_convert(old, Date.UTC(2026, 11, 1));
  assert.equal(r.err, SAVE_OK);
  const k = r.record;
  assert.equal(k.pc_count, 4);
  assert.deepEqual([k.pc_cell[0], k.pc_kind[0], k.pc_n[0], k.pc_ch[0], k.pc_wt[0], k.pc_ws[0], k.pc_wseen[0], k.pc_full[0]], [100, 107, 5, 2, 4, 3, 2, -1]);
  assert.deepEqual([k.pc_kind[1], k.pc_full[1], k.pc_at[1], k.pc_ch[1]], [117, 0, 9, -1]);
  assert.deepEqual([k.pc_kind[2], k.pc_took[2], k.pc_read[2]], [109, 2, 6]);
  assert.deepEqual([k.pc_kind[3], k.pc_n[3], k.pc_took[3]], [115, 12, 1]);
  assert.deepEqual([k.pf_count, k.pf_cell[0], k.pf_x[0], k.pf_y[0], k.pf_born[0]], [1, 100, 4, 5, 12]);
  assert.deepEqual([k.wm_count, k.wm_cell[0], k.wm_id[0], k.wm_cell[1], k.wm_id[1]], [2, 100, 5, 101, 2]);
  assert.deepEqual([k.tf_count, k.tf_cell[0], k.tf_id[0], k.tf_x[0], k.tf_y[0]], [1, 100, 7, 2, 3]);
  const left = r.dropped.map((d) => d.field).filter((f) => /^cells\{\}\{\}\.(ch|wt|ws|wseen|full|at|read|born|fresh)$|exp\.warm|\.tf$/.test(f));
  assert.deepEqual(left, []);
});
