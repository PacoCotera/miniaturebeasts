// Unit tests of rules/pieces.mjs: which front kinds are the stone family's, which check codes are its acts, and that each kind is sent to its module (all of which answer nothing for now).
// Run: node --test src/rules/pieces.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces_front, pieces_check, pieces_acts, pieces_confirm } from './pieces.mjs';
import { front_new, FRONT_NONE, FRONT_BUSH, FRONT_POD, FRONT_STONE, FRONT_CUP, FRONT_MARK, FRONT_TUFT, FRONT_CASSETTE } from './front.mjs';
import {
  CHECK_NONE, CHECK_PICK, CHECK_PUSH, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_MARK_FULL, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE,
  CHECK_FACE_STONE, CHECK_FACE_MARK, CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE,
} from '../data/codes.mjs';
import { game_new } from '../state/game.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';

function field() {
  return level_make(place_hand(6, 6), Uint8Array.from([0, 1]));
}

test('the five piece kinds are the stone family, the others are not', () => {
  const f = front_new();
  for (const kind of [FRONT_STONE, FRONT_CUP, FRONT_MARK, FRONT_TUFT, FRONT_CASSETTE]) {
    f.kind = kind;
    assert.equal(pieces_front(f), 1, `kind ${kind}`);
  }
  for (const kind of [FRONT_NONE, FRONT_BUSH, FRONT_POD]) {
    f.kind = kind;
    assert.equal(pieces_front(f), 0, `kind ${kind}`);
  }
});

test('the acts are the seven take, read and press codes and the cassette\'s two; the two faces and the older codes are not', () => {
  for (const a of [CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_MARK_FULL, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE, CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE]) assert.equal(pieces_acts(a), 1, `code ${a}`);
  for (const a of [CHECK_NONE, CHECK_PICK, CHECK_PUSH, CHECK_FACE_STONE, CHECK_FACE_MARK]) assert.equal(pieces_acts(a), 0, `code ${a}`);
});

test('each kind is sent to its module; what a module has not got answers nothing, and a press of fruit is the stones\' (rewrite-stones-2)', () => {
  const g = game_new();
  const lv = field();
  const f = front_new();
  for (const kind of [FRONT_STONE, FRONT_CUP, FRONT_TUFT]) {
    f.kind = kind;
    f.slot = 0;
    assert.equal(pieces_check(g, lv, f), CHECK_NONE, `kind ${kind}`);
  }
  f.kind = FRONT_MARK;   // filled by rewrite-marks-1: the field's mark at slot 0 is unread and not faded
  f.slot = 0;
  assert.equal(pieces_check(g, lv, f), CHECK_READ_MARK);
  f.kind = FRONT_BUSH;
  assert.equal(pieces_check(g, lv, f), CHECK_NONE);
  for (const a of [CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_TAKE_TUFT]) {   // the mark's two are marks.test.mjs's: no stone, cup or tuft is in this field
    assert.equal(pieces_confirm(g, lv, a, f), 0, `code ${a}`);
  }
  for (const a of [CHECK_PRESS_STONE, CHECK_PRESS_TREE]) assert.equal(pieces_confirm(game_new(), lv, a, f), 1, `code ${a}`);   // the fruit is pressed into Essence: a turn is spent
});
