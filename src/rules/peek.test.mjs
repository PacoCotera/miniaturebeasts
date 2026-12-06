// Unit tests of what the peek marks (rules/peek.mjs) on a small made-up level. Run: node --test src/rules/peek.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { peek_new, peek_fill } from './peek.mjs';
import { call_press } from './call.mjs';
import { game_new, game_set_pos, game_set_bare, game_here } from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { piece_tuft_load } from '../state/pieces.mjs';
import { LOOK_MARK_POD, LOOK_MARK_FRUIT, LOOK_MARK_CHARGE, LOOK_MARK_DEW, LOOK_MARK_TUFT } from '../data/look.mjs';
import { GROUND_MEADOW, HOW_GROUND } from '../data/hold.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats) {
  const p = place_hand(w, h);
  for (const f of feats) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.ch !== undefined) p.fit[0].feat_ch[s] = f.ch;
    if (f.full !== undefined) p.fit[0].feat_full[s] = Number(f.full);
  }
  return level_make(p, blocked);
}
const marks = (out) => Array.from({ length: out.count }, (_, i) => [out.mark[i], out.x[i], out.y[i]]);

test('nothing is marked under the veil, and a Call shows the fruit and the pod in sight, row by row', () => {
  const lv = field(30, 30, [{ kind: FEAT_BUSH, id: 0, x: 18, y: 14 }, { kind: FEAT_BUSH, id: 1, x: 13, y: 12 }]);
  const g = game_new();
  game_set_pos(g, 15, 16);
  podw_put(game_here(g).pod, 16, 13, GROUND_MEADOW, HOW_GROUND);
  const out = peek_new();
  peek_fill(out, g, lv);
  assert.equal(out.count, 0);
  call_press(g, lv);
  peek_fill(out, g, lv);
  assert.deepEqual(marks(out), [[LOOK_MARK_FRUIT, 13, 12], [LOOK_MARK_POD, 16, 13], [LOOK_MARK_FRUIT, 18, 14]]);
});

test('a charged stone, a full cup and a tuft in sight are marked in their row; an empty cup is not', () => {
  const lv = field(30, 30, [
    { kind: FEAT_STONE, id: 0, x: 17, y: 15, ch: 2 }, { kind: FEAT_CUP, id: 0, x: 13, y: 13, full: true }, { kind: FEAT_CUP, id: 1, x: 14, y: 14, full: false },
  ]);
  const g = game_new();
  game_set_pos(g, 15, 16);
  piece_tuft_load(game_here(g).piece, 16, 17, 0);
  call_press(g, lv);
  const out = peek_new();
  peek_fill(out, g, lv);
  assert.deepEqual(marks(out), [[LOOK_MARK_DEW, 13, 13], [LOOK_MARK_CHARGE, 17, 15], [LOOK_MARK_TUFT, 16, 17]]);
});

test('a full cup and a charged stone under the veil are not marked: only those in sight are', () => {
  const lv = field(30, 30, [{ kind: FEAT_CUP, id: 0, x: 13, y: 13, full: true }, { kind: FEAT_STONE, id: 0, x: 2, y: 2, ch: 2 }]);
  const g = game_new();
  game_set_pos(g, 15, 16);
  const out = peek_new();
  peek_fill(out, g, lv);
  assert.equal(out.count, 0);
  call_press(g, lv);
  peek_fill(out, g, lv);
  assert.deepEqual(marks(out), [[LOOK_MARK_DEW, 13, 13]]);
});

test('a bush with no fruit left is not marked', () => {
  const lv = field(30, 30, [{ kind: FEAT_BUSH, id: 0, x: 15, y: 12 }]);
  const g = game_new();
  game_set_pos(g, 15, 16);
  call_press(g, lv);
  game_set_bare(g, g.slot, 0, 1);
  const out = peek_new();
  peek_fill(out, g, lv);
  assert.equal(out.count, 0);
});
