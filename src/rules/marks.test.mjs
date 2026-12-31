// Unit tests of rules/marks.mjs from the reference's own answers (strikeWorth, strikeGain, readStrike :1368-1378, nearStrike :894, the label :2916).
// Run: node --test src/rules/marks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { marks_check, marks_confirm, marks_left, marks_near, marks_check_a } from './marks.mjs';
import { CHECK_NONE, CHECK_READ_MARK, CHECK_MARK_FULL, EV_READ_MARK, MSG_READ_MARK, MSG_MARK_FULL } from '../data/codes.mjs';
import { MAT_D, CAP, GROUND_ROCK, GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_MARK } from '../data/pieces.mjs';
import { game_new, game_here, game_cell_lift } from '../state/game.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { level_mark_add } from '../state/level.mjs';
import { status_new, status_fill } from './status.mjs';
import { lines_middle } from '../ui/lines.mjs';
import { DIR_UP } from '../data/walk.mjs';

// A meadow (tier 1: a mark pays 2) with two baked marks: slot 0 at (3, 3) aged 4 turns at turn 0, slot 1 at (6, 3) aged 13 (faded). He stands in cell 5 at (3, 5), the world turn is 3.
function field(ground) {
  const p = place_hand(9, 9);
  const first = place_hand_piece(p, 0, FEAT_MARK, 0, 3, 3);
  p.fit[0].feat_age[first] = 4;
  p.fit[0].feat_glass[first] = 1;
  const second = place_hand_piece(p, 0, FEAT_MARK, 1, 6, 3);
  p.fit[0].feat_age[second] = 13;
  if (ground) p.ground = ground;
  const g = game_new();
  g.slot = 5;
  g.x = 3;
  g.y = 5;
  g.trip.turn = 3;
  return { g, lv: level_make(p, Uint8Array.from([0, 1])) };
}

test('an unread, unfaded mark is the read check with its gain; a faded one is nothing', () => {
  const { g, lv } = field();
  assert.equal(marks_check(g, lv, 0), CHECK_READ_MARK);
  assert.equal(marks_check_a(g, lv, 0), 2);
  assert.equal(marks_left(g, lv, 0), 1);
  assert.equal(marks_check(g, lv, 1), CHECK_NONE);
  assert.equal(marks_left(g, lv, 1), 0);
});

test('a mark fades 12 world turns after it was born', () => {
  const { g, lv } = field();
  g.trip.turn = 7;
  assert.equal(marks_check(g, lv, 0), CHECK_READ_MARK);
  g.trip.turn = 8;
  assert.equal(marks_check(g, lv, 0), CHECK_NONE);
});

test('reading adds the tier\'s Data, is read with the turn, spends a turn and is nothing after', () => {
  const { g, lv } = field();
  assert.equal(marks_confirm(g, lv, 0), 1);
  const p = game_here(g).piece;
  assert.equal(g.hold.mat[MAT_D], 2);
  assert.equal(p.took[0], 2);
  assert.equal(p.read[0], 3);
  assert.equal(g.msg_kind, MSG_READ_MARK);
  assert.equal(g.msg_a, 2);
  assert.equal(g.ev_kind[0], EV_READ_MARK);
  assert.equal(marks_check(g, lv, 0), CHECK_NONE);
  assert.equal(marks_left(g, lv, 0), 0);
  assert.equal(marks_confirm(g, lv, 0), 0);
  assert.equal(g.hold.mat[MAT_D], 2);
});

test('a rock field pays 4 and a cave 5', () => {
  const rock = field(GROUND_ROCK);
  assert.equal(marks_check_a(rock.g, rock.lv, 0), 4);
  const cave = field(GROUND_CAVE);
  assert.equal(marks_check_a(cave.g, cave.lv, 0), 5);
});

test('with room for part: the part goes in, the mark keeps what was taken and stays unread; the next read takes the rest', () => {
  const { g, lv } = field(GROUND_ROCK);
  hold_set_mat(g.hold, MAT_D, CAP - 1);
  assert.equal(marks_check_a(g, lv, 0), 1);
  assert.equal(marks_confirm(g, lv, 0), 1);
  const p = game_here(g).piece;
  assert.equal(g.hold.mat[MAT_D], CAP);
  assert.equal(p.took[0], 1);
  assert.equal(p.read[0], -1);
  assert.equal(marks_check(g, lv, 0), CHECK_MARK_FULL);
  hold_set_mat(g.hold, MAT_D, 0);
  assert.equal(marks_check_a(g, lv, 0), 3);
  assert.equal(marks_confirm(g, lv, 0), 1);
  assert.equal(p.took[0], 4);
  assert.equal(p.read[0], 3);
});

test('a full hold: the hold-full check and line, nothing spent, the mark stays', () => {
  const { g, lv } = field();
  hold_set_mat(g.hold, MAT_D, CAP);
  assert.equal(marks_check(g, lv, 0), CHECK_MARK_FULL);
  assert.equal(marks_left(g, lv, 0), 0);
  assert.equal(marks_confirm(g, lv, 0), 0);
  assert.equal(g.msg_kind, MSG_MARK_FULL);
  assert.equal(game_here(g).piece.took[0], 0);
  assert.equal(game_here(g).piece.read[0], -1);
});

test('the nearest unread mark seen on the screen is faced, its distance Manhattan; faded, read and full-hold marks are not', () => {
  const { g, lv } = field();
  const out = { x: 0, y: 0, d: 0 };
  assert.equal(marks_near(g, lv, out), 0);   // under the veil
  game_cell_lift(g, 5, 3, 3);
  assert.equal(marks_near(g, lv, out), 1);
  assert.deepEqual([out.x, out.y, out.distance], [3, 3, 2]);
  g.x = 3;
  g.y = 3;
  assert.equal(marks_near(g, lv, out), 0);   // the mark on his own tile is not one to face
  assert.equal(marks_left(g, lv, 0), 1);   // but it still counts as one to take
  g.x = 3;
  g.y = 5;
  marks_confirm(g, lv, 0);
  assert.equal(marks_near(g, lv, out), 0);
  const full = field();
  hold_set_mat(full.g.hold, MAT_D, CAP);
  assert.equal(marks_near(full.g, full.lv, out), 0);
});

test('a fresh mark carries the turn the place kept', () => {
  const { g, lv } = field();
  const p = game_here(g).piece;
  p.fresh_born[0] = 1;
  p.fresh_n = 1;
  const s = level_mark_add(lv, 0, 5, 5);
  assert.equal(marks_check(g, lv, s), CHECK_READ_MARK);
  g.trip.turn = 13;
  assert.equal(marks_check(g, lv, s), CHECK_NONE);
});


test('a mark in front gives the status the Data a read adds, and the bottom line leads with it', () => {
  const { g, lv } = field();
  lv.veilable.fill(0);   // a mark under the veil says "Veiled · Call to see" instead
  g.y = 4;
  g.facing = DIR_UP;
  const st = status_new();
  status_fill(st, g, lv);
  assert.equal(st.check, CHECK_READ_MARK);
  assert.equal(st.check_a, 2);
  const forms = lines_middle(st, 'meadow');
  assert.deepEqual(forms.slice(0, 2), ['strike mark · +2 Data', '+2 Data']);
});
