// Unit tests of rules/cups.mjs from the reference's own answers (takeDew :3057, takeTuft :3021, the refills :3366 and :4059).
// Run: node --test src/rules/cups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cups_check, cups_confirm, cups_left, cups_turn, cups_fog, tufts_check, tufts_confirm, tufts_left } from './cups.mjs';
import { CHECK_NONE, CHECK_TAKE_DEW, CHECK_TAKE_TUFT, EV_TOOK_DEW, EV_TOOK_TUFT, MSG_TOOK_ESSENCE, MSG_REFUSE_DEW, MSG_REFUSE_TUFT } from '../data/codes.mjs';
import { MAT_S, CAP } from '../data/hold.mjs';
import { game_new, game_here } from '../state/game.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { piece_tuft_load } from '../state/pieces.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';

// A place with a full cup (slot 0, at 3,3) and an empty one (slot 1, at 5,3); he stands in cell 5.
function field() {
  const p = place_hand(9, 9);
  const full = place_hand_piece(p, 0, FEAT_CUP, 0, 3, 3);
  p.fit[0].feat_full[full] = 1;
  place_hand_piece(p, 0, FEAT_CUP, 1, 5, 3);
  const g = game_new();
  g.slot = 5;
  return { g, lv: level_make(p, Uint8Array.from([0, 1])) };
}

test('a full cup is the dew\'s check; an empty one is nothing', () => {
  const { g, lv } = field();
  assert.equal(cups_check(g, lv, 0), CHECK_TAKE_DEW);
  assert.equal(cups_check(g, lv, 1), CHECK_NONE);
  assert.equal(cups_left(g, lv, 0), 1);
  assert.equal(cups_left(g, lv, 1), 0);
});

test('taking the dew empties the cup, keeps the action, gives 1 Essence and spends a turn', () => {
  const { g, lv } = field();
  g.acts = 7;
  assert.equal(cups_confirm(g, lv, 0), 1);
  const p = game_here(g).piece;
  assert.equal(p.full[0], 0);
  assert.equal(p.at[0], 7);
  assert.equal(g.hold.mat[MAT_S], 1);
  assert.equal(g.msg_kind, MSG_TOOK_ESSENCE);
  assert.equal(g.ev_kind[0], EV_TOOK_DEW);
  assert.equal(cups_check(g, lv, 0), CHECK_NONE);
});

test('a hold at its most of Essence refuses and spends nothing', () => {
  const { g, lv } = field();
  hold_set_mat(g.hold, MAT_S, CAP);
  assert.equal(cups_confirm(g, lv, 0), 0);
  assert.equal(g.msg_kind, MSG_REFUSE_DEW);
  assert.equal(game_here(g).piece.full[0], -1);
  assert.equal(g.hold.mat[MAT_S], CAP);
});

test('the world turn over a marked cell fills its cups; an unmarked cell keeps them', () => {
  const { g, lv } = field();
  cups_turn(g, lv);
  assert.equal(game_here(g).piece.full[1], -1);
  g.weather.marks[5] = 1;
  cups_turn(g, lv);
  assert.equal(cups_check(g, lv, 1), CHECK_TAKE_DEW);
});

test('under the fog bank a cup emptied three actions ago fills again, not before', () => {
  const { g, lv } = field();
  weather_bank_set(g.weather, { x: 5.5, y: 0.5, dx: 0, dy: 0, at: 0 });   // cell 5 is (5, 0) on the map's row
  g.acts = 10;
  cups_confirm(g, lv, 0);
  g.acts = 12;
  cups_fog(g, lv);
  assert.equal(cups_check(g, lv, 0), CHECK_NONE);
  g.acts = 13;
  cups_fog(g, lv);
  assert.equal(cups_check(g, lv, 0), CHECK_TAKE_DEW);
});

test('out of the bank the cups stay empty', () => {
  const { g, lv } = field();
  weather_bank_set(g.weather, { x: 50, y: 50, dx: 0, dy: 0, at: 0 });
  g.acts = 50;
  cups_confirm(g, lv, 0);
  g.acts = 60;
  cups_fog(g, lv);
  assert.equal(cups_check(g, lv, 0), CHECK_NONE);
});

test('a tuft is picked up for 1 Essence and leaves the ground', () => {
  const { g, lv } = field();
  const p = game_here(g).piece;
  piece_tuft_load(p, 2, 2, 9);
  piece_tuft_load(p, 4, 4, 10);
  assert.equal(tufts_check(g, 1), CHECK_TAKE_TUFT);
  assert.equal(tufts_left(g, 1), 1);
  assert.equal(tufts_confirm(g, 0), 1);
  assert.equal(p.tuft_n, 1);
  assert.equal(p.tuft_id[0], 10);
  assert.equal(g.hold.mat[MAT_S], 1);
  assert.equal(g.ev_kind[0], EV_TOOK_TUFT);
  assert.equal(g.msg_kind, MSG_TOOK_ESSENCE);
  assert.equal(tufts_check(g, 1), CHECK_NONE);
  assert.equal(tufts_left(g, 1), 0);
});

test('a full hold keeps the tuft on the ground and takes no turn', () => {
  const { g, lv } = field();
  const p = game_here(g).piece;
  piece_tuft_load(p, 2, 2, 9);
  hold_set_mat(g.hold, MAT_S, CAP);
  assert.equal(tufts_confirm(g, 0), 0);
  assert.equal(g.msg_kind, MSG_REFUSE_TUFT);
  assert.equal(p.tuft_n, 1);
});
