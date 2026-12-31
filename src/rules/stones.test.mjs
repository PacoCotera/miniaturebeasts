// Unit tests of rules/stones.mjs from the reference's own answers (stoneCharge :1415, the label :2915, takeCharge :3060, pressFruit :3012, nearStone :894). The warm choice's are stones-warm.test.mjs.
// Run: node --test src/rules/stones.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stones_check, stones_press_check, stones_press_confirm, stones_confirm, stones_left, stones_near, stones_act } from './stones.mjs';
import {
  CHECK_NONE, CHECK_TAKE_CHARGE, CHECK_PRESS_STONE, CHECK_PRESS_TREE, EV_TOOK_CHARGE, EV_PRESSED, MSG_TOOK_CHARGE, MSG_REFUSE_CHARGE, MSG_STONE_KEEPS, MSG_PRESS_NO_ROOM, MSG_PRESS_LOST, MSG_TOOK_ESSENCE,
} from '../data/codes.mjs';
import { LEFT_CHARGE, LEFT_WARM, MAT_E, MAT_S, CAP } from '../data/hold.mjs';
import { game_new, game_here, game_seen_lift } from '../state/game.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { piece_set_wt, piece_set_ws, piece_warm_add } from '../state/pieces.mjs';
import { left_new } from './left.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { walk_press } from './walk.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { MSG_TEACH_STONE, MSG_TEACH_WARM, MSG_BLOCK_STONE } from '../data/codes.mjs';

// A place of 9 x 9 with a stone made with charge 2 (slot 0, at 3,3), a plain one (slot 1, at 5,3) and a tall tree-masked tile at 7,7; he stands in cell 5.
function field(stones) {
  const p = place_hand(9, 9);
  p.press[7 * 9 + 7] = 2;
  p.tiles[7 * 9 + 6] = 7;     // a rock that blocks
  for (const f of stones || [{ kind: FEAT_STONE, id: 0, x: 3, y: 3, ch: 2 }, { kind: FEAT_STONE, id: 1, x: 5, y: 3 }]) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.ch !== undefined) p.fit[0].feat_ch[s] = f.ch;
  }
  const g = game_new();
  g.slot = 5;
  g.x = 1;
  g.y = 3;
  return { g, lv: level_make(p, Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 1])) };
}

test('a storm stone is the charge it has; a plain one is nothing until the sun warms it, and warm it is 1', () => {
  const { g, lv } = field();
  assert.equal(stones_check(g, lv, 0), CHECK_TAKE_CHARGE);
  assert.equal(stones_check(g, lv, 1), CHECK_NONE);
  assert.equal(stones_left(g, lv, 0), LEFT_CHARGE);
  assert.equal(stones_left(g, lv, 1), 0);
  piece_warm_add(game_here(g).piece, 1);
  assert.equal(stones_check(g, lv, 1), CHECK_TAKE_CHARGE);
  assert.equal(stones_left(g, lv, 1), LEFT_WARM);
  piece_set_wt(game_here(g).piece, 1, g.trip.turn);   // drawn this turn: no longer warm
  assert.equal(stones_check(g, lv, 1), CHECK_NONE);
});

test('taking a storm charge: the Energy goes in, the stone keeps nothing, it is drawn, one action', () => {
  const { g, lv } = field();
  assert.equal(stones_confirm(g, lv, 0), 1);
  const p = game_here(g).piece;
  assert.equal(g.hold.mat[MAT_E], 2);
  assert.equal(p.ch[0], 0);
  assert.equal(p.wt[0], g.trip.turn);
  assert.equal(g.msg_kind, MSG_TOOK_CHARGE);
  assert.equal(g.msg_a, 2);
  assert.equal(g.ev_kind[0], EV_TOOK_CHARGE);
  assert.equal(stones_check(g, lv, 0), CHECK_NONE);
});

test('a charge that does not fit all keeps the rest, and says so', () => {
  const { g, lv } = field();
  hold_set_mat(g.hold, MAT_E, CAP - 1);
  assert.equal(stones_confirm(g, lv, 0), 1);
  assert.equal(g.hold.mat[MAT_E], CAP);
  assert.equal(game_here(g).piece.ch[0], 1);
  assert.equal(g.msg_kind, MSG_STONE_KEEPS);
});

test('a hold at its most of Energy refuses, spends nothing and does not draw the stone', () => {
  const { g, lv } = field();
  hold_set_mat(g.hold, MAT_E, CAP);
  assert.equal(stones_confirm(g, lv, 0), 0);
  assert.equal(g.msg_kind, MSG_REFUSE_CHARGE);
  assert.equal(game_here(g).piece.wt[0], -1);
  assert.equal(game_here(g).piece.ch[0], -1);
});

test('a warm stone gives 2 and no charge is kept', () => {
  const { g, lv } = field();
  piece_set_ws(game_here(g).piece, 1, g.trip.turn);
  assert.equal(stones_confirm(g, lv, 1), 1);
  assert.equal(g.hold.mat[MAT_E], 2);
  assert.equal(game_here(g).piece.ch[1], -1);
  assert.equal(game_here(g).piece.wt[1], g.trip.turn);
});

test('Face the stone: the nearest seen charged stone while he carries no Energy; the first of a tie', () => {
  const { g, lv } = field([{ kind: FEAT_STONE, id: 0, x: 3, y: 3, ch: 2 }, { kind: FEAT_STONE, id: 1, x: 5, y: 3, ch: 3 }, { kind: FEAT_STONE, id: 2, x: 7, y: 5, ch: 2 }]);
  const out = left_new();
  assert.equal(stones_near(g, lv, out), 0);   // nothing is seen yet: the veil's tiles are under it unless no Call could reach them
  for (let i = 0; i < 3; i++) for (const [x, y] of [[3, 3], [5, 3], [7, 5]]) game_seen_lift(g, x, y);
  const o = { x: 0, y: 0, d: 0 };
  const got = stones_near(g, lv, o);
  assert.equal(got, 1);
  assert.deepEqual([o.x, o.y, o.distance], [3, 3, 2]);   // (3, 3) is 2 from (1, 3); (5, 3) is 4
  hold_set_mat(g.hold, MAT_E, 1);
  assert.equal(stones_near(g, lv, o), 0);
});

test('fruit pressed: +2 Essence, the hand is empty, refused only at the most, the extra lost with room for 1', () => {
  const { g, lv } = field();
  g.carry = 1;
  assert.equal(stones_check(g, lv, 1), CHECK_PRESS_STONE);   // the plain stone has nothing to take, so the button is the fruit's
  assert.equal(stones_check(g, lv, 0), CHECK_TAKE_CHARGE);   // a charged one takes the charge, fruit or not
  assert.equal(stones_press_confirm(g), 1);
  assert.equal(g.hold.mat[MAT_S], 2);
  assert.equal(g.carry, 0);
  assert.equal(g.msg_kind, MSG_TOOK_ESSENCE);
  assert.equal(g.ev_kind[0], EV_PRESSED);
  g.carry = 1;
  hold_set_mat(g.hold, MAT_S, CAP - 1);
  assert.equal(stones_press_confirm(g), 1);
  assert.equal(g.hold.mat[MAT_S], CAP);
  assert.equal(g.msg_kind, MSG_PRESS_LOST);
  g.carry = 1;
  assert.equal(stones_press_confirm(g), 0);
  assert.equal(g.msg_kind, MSG_PRESS_NO_ROOM);
  assert.equal(g.carry, 1);
});

test('what fruit can be pressed on: a stone, a rock by the press mask, a tree by its mask; plain ground nothing', () => {
  const { g, lv } = field();
  assert.equal(stones_press_check(lv, 3, 3), CHECK_PRESS_STONE);
  assert.equal(stones_press_check(lv, 1, 1), CHECK_NONE);
  assert.equal(stones_press_check(lv, 6, 7), CHECK_NONE);   // a rock with no press mask
  lv.grid.press[7 * 9 + 6] = 1;
  assert.equal(stones_press_check(lv, 6, 7), CHECK_PRESS_STONE);
  lv.grid.press[7 * 9 + 6] = 2;
  assert.equal(stones_press_check(lv, 6, 7), CHECK_PRESS_TREE);
});

test('the ring of a warm stone within 3 tiles, seen, is seen at the end of an action; a far one, a storm one and a cold one are not', () => {
  const { g, lv } = field([{ kind: FEAT_STONE, id: 0, x: 3, y: 3 }, { kind: FEAT_STONE, id: 1, x: 8, y: 3 }, { kind: FEAT_STONE, id: 2, x: 2, y: 2, ch: 2 }, { kind: FEAT_STONE, id: 3, x: 2, y: 4 }]);
  const p = game_here(g).piece;
  g.trip.turn = 4;
  for (const id of [0, 1, 2]) piece_warm_add(p, id);   // the cold one (k3) is not listed
  for (const [x, y] of [[3, 3], [8, 3], [2, 2], [2, 4]]) game_seen_lift(g, x, y);
  stones_act(g, lv);
  assert.deepEqual([p.wseen[0], p.wseen[1], p.wseen[2], p.wseen[3]], [4, -1, -1, -1]);
});


test('walking into a stone that gives Energy says the stone\'s own line, not "in the way"; a cold stone says it', () => {
  const { g, lv } = field();
  for (const [x, y] of [[3, 3], [5, 3]]) game_seen_lift(g, x, y);
  g.x = 2;
  walk_press(g, lv, DIR_RIGHT);   // the charged stone at 3,3
  assert.equal(g.msg_kind, MSG_TEACH_STONE);
  g.x = 4;
  walk_press(g, lv, DIR_RIGHT);   // the plain stone at 5,3: cold
  assert.equal(g.msg_kind, MSG_BLOCK_STONE);
  piece_warm_add(game_here(g).piece, 1);
  walk_press(g, lv, DIR_RIGHT);   // warm now
  assert.equal(g.msg_kind, MSG_TEACH_WARM);
  hold_set_mat(g.hold, MAT_E, 2);   // Energy already in the hold: the stone still gives, the bump still names it
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_TEACH_WARM);
  g.x = 2;
  walk_press(g, lv, DIR_RIGHT);
  assert.equal(g.msg_kind, MSG_TEACH_STONE);
});
