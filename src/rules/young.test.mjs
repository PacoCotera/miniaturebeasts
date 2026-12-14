// Her young's two bars: the part always holds her pod's step, is 7, 5, 3 and 2 steps wide as her squares fill, never under two,
// narrows inside the one before, and does not always give way at the same side.
// Run: node --test src/rules/young.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SET_SEEDS } from '../data/sets.mjs';
import { GOT_COAT, GOT_FACE, HAB_N } from '../data/habit.mjs';
import { YOUNG_STEPS } from '../data/her.mjs';
import { young_step, young_lo, young_width, young_fill, YOUNG_TINT, YOUNG_EYES } from './young.mjs';
import { her_record_new } from './her.mjs';

const WIDTH = [7, 5, 3, 2];
const IDS = Array.from({ length: 200 }, (_, i) => i * 5 + 1);

test('at every narrowing the part holds her pod\'s step, is 7, 5, 3 then 2 wide, inside the seven steps', () => {
  for (const seed of [SET_SEEDS[0], SET_SEEDS[23], SET_SEEDS[SET_SEEDS.length - 1]]) {
    for (const id of IDS) {
      for (const bar of [YOUNG_TINT, YOUNG_EYES]) {
        const step = young_step(seed, id, bar);
        assert.ok(step >= 0 && step < YOUNG_STEPS);
        for (let seen = 0; seen <= 3; seen++) {
          const lo = young_lo(seed, id, bar, seen), width = young_width(seen);
          assert.equal(width, WIDTH[seen]);
          assert.ok(width >= 2);
          assert.ok(lo >= 0 && lo + width <= YOUNG_STEPS, 'inside');
          assert.ok(step >= lo && step < lo + width, seed + ' ' + id + ' bar ' + bar + ' seen ' + seen);
        }
      }
    }
  }
});

test('each narrowing stays inside the part before it', () => {
  for (const id of IDS) {
    for (const bar of [YOUNG_TINT, YOUNG_EYES]) {
      for (let seen = 1; seen <= 3; seen++) {
        const lo = young_lo(SET_SEEDS[5], id, bar, seen), before = young_lo(SET_SEEDS[5], id, bar, seen - 1);
        assert.ok(lo >= before && lo + young_width(seen) <= before + young_width(seen - 1));
      }
    }
  }
});

test('after all three the true step is not always at the same end of the last two', () => {
  const count = { low: 0, high: 0 };
  for (const id of IDS) {
    for (const bar of [YOUNG_TINT, YOUNG_EYES]) {
      if (young_step(SET_SEEDS[5], id, bar) === young_lo(SET_SEEDS[5], id, bar, 3)) count.low++; else count.high++;
    }
  }
  assert.ok(count.low > 100 && count.high > 100, JSON.stringify(count));
});

test('her record gets the bars from the habits\' squares: a coat square narrows tint, a face square eyes', () => {
  const rec = her_record_new();
  const seed = SET_SEEDS[3];
  young_fill(rec, seed, 40);
  assert.equal(rec.young, 1);
  assert.deepEqual([rec.tint_n, rec.eyes_n], [7, 7]);
  rec.habit[1] = GOT_COAT; rec.habit[2] = GOT_COAT | GOT_FACE;
  young_fill(rec, seed, 40);
  assert.deepEqual([rec.tint_n, rec.eyes_n], [3, 5]);
  for (let hab = 1; hab < HAB_N; hab++) rec.habit[hab] = GOT_COAT | GOT_FACE;
  young_fill(rec, seed, 40);
  assert.deepEqual([rec.tint_n, rec.eyes_n], [2, 2]);
  assert.equal(rec.tint_lo, young_lo(seed, 40, YOUNG_TINT, 3));
});

test('a seed the table was not baked for has no block', () => {
  const rec = her_record_new();
  young_fill(rec, 99999, 40);
  assert.equal(rec.young, 0);
});
