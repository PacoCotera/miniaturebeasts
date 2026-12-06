// The stream's questions against the reference's own (makeRng: chance(p) is `draw / 2^32 < p`, pick is floor(draw * n / 2^32)). Run: node --test src/rules/dice-stream.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice_stream_new, dice_stream_next, dice_stream_chance, dice_stream_pick } from './dice.mjs';
import { TURN_COME_OUT, TURN_TO_CAVE, TURN_MOVES, TURN_HABITAT, TURN_STONE_CHARGES } from '../data/turn.mjs';

const SHARES = [[.12, TURN_COME_OUT], [.3, TURN_TO_CAVE], [.45, TURN_MOVES], [.8, TURN_HABITAT], [.6, TURN_STONE_CHARGES]];

test('each share: the whole threshold answers as the reference\'s comparison for the draws each side of it and the ends', () => {
  for (const [p, t] of SHARES) {
    for (const d of [0, 1, t - 2, t - 1, t, t + 1, 4294967295]) {
      const ref = d / 4294967296 < p;
      assert.equal(d < t, ref, `p ${p} draw ${d}`);
    }
  }
});

test('each share: every draw of a long stream gives the reference\'s answer', () => {
  const a = dice_stream_new(777);
  const b = dice_stream_new(777);
  for (let i = 0; i < 20000; i++) {
    for (const [p, t] of SHARES) {
      const ref = dice_stream_next(b) / 4294967296 < p;
      assert.equal(dice_stream_chance(a, t) === 1, ref);
    }
  }
});

test('pick: the index is floor(draw * n / 2^32) and no draw is made for an empty list', () => {
  const a = dice_stream_new(9);
  const b = dice_stream_new(9);
  for (let n = 1; n < 40; n++) {
    const d = dice_stream_next(b);
    assert.equal(dice_stream_pick(a, n), Math.floor((d * n) / 4294967296));
  }
  const before = a[0];
  assert.equal(dice_stream_pick(a, 0), -1);
  assert.equal(a[0], before);
});
