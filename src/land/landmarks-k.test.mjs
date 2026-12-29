import test from 'node:test';
import assert from 'node:assert/strict';
import { LM_WORDS, LM_KINDS, LM_NAME_WORDS, LM_NAME_MAX, LM_SIGNATURE, LM_SHARE, LM_CELLS, LM_SLOT_CAP, LM_HOLLOW }
  from './landmarks-k.mjs';

test('four kinds with a word and a list of names each; the Hollow Tree has none of its own to turn', () => {
  assert.equal(LM_KINDS, 4);
  assert.equal(LM_WORDS.length, LM_KINDS + 2);   // and the Watch Stone and the Great Root
  assert.equal(LM_NAME_WORDS.length, LM_WORDS.length);
  for (const names of LM_NAME_WORDS) assert.ok(names.length <= LM_NAME_MAX);
  assert.ok(!LM_SIGNATURE.includes(LM_HOLLOW));
  assert.equal(LM_SIGNATURE.length, 3);
});

test('a region holds a kind\'s share of its cells with room to spare', () => {
  assert.equal(LM_SHARE, 1 / 40);
  assert.ok(3 * Math.ceil(LM_SHARE * LM_CELLS) + 1 <= LM_SLOT_CAP);
});
