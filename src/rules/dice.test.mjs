// Unit test of the dice: a tag held in a buffer of character codes draws what the same string does.
// Run: node --test src/rules/dice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice_draw_isis, dice_draw_isib } from './dice.mjs';

test('a tag in a buffer gives the same draw as the string of those characters', () => {
  const buf = new Uint8Array(24);
  for (const tag of ['', 'bed', 'n12water', 'nb7', 'n1000000000third']) {
    for (let i = 0; i < tag.length; i++) buf[i] = tag.charCodeAt(i);
    assert.equal(dice_draw_isib(1, 'pick', 8, buf, tag.length), dice_draw_isis(1, 'pick', 8, tag), tag);
  }
  for (let i = 0; i < 8; i++) buf[i] = 'n12water'.charCodeAt(i);
  assert.equal(dice_draw_isib(1, 'pick', 8, buf, 8), 654416102);
});
