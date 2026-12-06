// The numbers the palette's source calls free: node --test tools/palette-free.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { free_slots, undrawn_slots } from '../parity/palette-free.mjs';

test('no number a kind\'s colour may take is drawn by a baked place', () => {
  const undrawn = new Set(undrawn_slots());
  for (const number of free_slots()) {
    assert.ok(undrawn.has(number), 'number ' + number + ' is drawn by a baked place: move it out of `free` and `kinds`');
  }
});

test('the numbers a kind\'s colour may take are all above the page\'s core colours', () => {
  assert.ok(free_slots().every((number) => number >= 48));
});
