// The reads of a place's pieces (state/pieces.mjs): the reference's stormCharge, stoneWarm, stoneCharge, cupFull, strikeFaded and strikeIsRead, on a hand-made level record and place record.
// Run: node --test src/state/pieces-read.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { STRIKE_FADE } from '../data/pieces.mjs';
import { piece_new, piece_set_ch, piece_set_wt, piece_set_ws, piece_set_full, piece_set_read, piece_warm_add, stone_charge, stone_warm, stone_pull, cup_full, mark_faded, mark_read, tuft_at } from './pieces.mjs';

const lv = { feat_ch: Uint8Array.from([2, 0]), feat_full: Uint8Array.from([0, 1]), feat_fresh: Uint8Array.from([0, 0]), feat_age: Uint8Array.from([0, 5]) };

test('a charge is what the place kept, else what the stone was made with', () => {
  const p = piece_new();
  assert.equal(stone_charge(lv, p, 0), 2);
  piece_set_ch(p, 0, 0);
  assert.equal(stone_charge(lv, p, 0), 0);
});

test('a stone is warm when the sun warmed it this turn or it is listed, unless it holds a charge, was drawn this turn or is in a cave', () => {
  const p = piece_new();
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 0 }, 10), 0);
  piece_set_ws(p, 1, 10);
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 0 }, 10), 1);
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 0 }, 11), 0);
  piece_warm_add(p, 7);
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 0 }, 11), 1);
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 1 }, 11), 0);   // a cave has none
  piece_set_wt(p, 1, 11);
  assert.equal(stone_warm(lv, p, { slot: 1, id: 7, cave: 0 }, 11), 0);   // drawn this turn
  assert.equal(stone_warm(lv, p, { slot: 0, id: 7, cave: 0 }, 11), 0);   // a stone with a charge is not warm
});

test('a stone is pulled for its charge, else for 1 when warm', () => {
  const p = piece_new();
  assert.equal(stone_pull(lv, p, { slot: 0, id: 3, cave: 0 }, 10), 2);
  piece_set_ws(p, 1, 10);
  assert.equal(stone_pull(lv, p, { slot: 1, id: 3, cave: 0 }, 10), 1);
  assert.equal(stone_pull(lv, p, { slot: 1, id: 3, cave: 0 }, 11), 0);
});

test('a cup is full as kept, else as made; a mark is read once and fades STRIKE_FADE turns after it came', () => {
  const p = piece_new();
  assert.equal(cup_full(lv, p, 1), true);
  piece_set_full(p, 1, 0);
  assert.equal(cup_full(lv, p, 1), false);
  assert.equal(mark_read(p, 1), false);
  piece_set_read(p, 1, 4);
  assert.equal(mark_read(p, 1), true);
  assert.equal(mark_faded(lv, p, 1, STRIKE_FADE - 5 - 1), 0);   // born at turn -5
  assert.equal(mark_faded(lv, p, 1, STRIKE_FADE - 5), 1);
  assert.equal(tuft_at(p, 1, 1), -1);
});
