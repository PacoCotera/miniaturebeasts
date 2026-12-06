import test from 'node:test';
import assert from 'node:assert/strict';
import { lm_cell_key, lm_turn, lm_name_key } from './landmarks-hash.mjs';

// The values are the reference's own hash(seed, 'gen7', 'landmark', 'split-stone', 3, 4, 77) and its kin, read from the game at f901589.
test('the keys are the reference\'s hash of the same parts', () => {
  assert.equal(lm_cell_key(1, 2, 3, 4, 77), 1894685214);
  assert.equal(lm_cell_key(7, 2, 3, 4, 77), 1169047869);
  assert.equal(lm_cell_key(4242, 2, 3, 4, 77), 2914276118);
  assert.deepEqual([1, 7, 4242].map(lm_turn), [0, 1, 1]);
  assert.equal(lm_name_key(1, 1, 2, 3, 5), 3194036700);
  assert.equal(lm_name_key(7, 1, 2, 3, 5), 1006890123);
});
