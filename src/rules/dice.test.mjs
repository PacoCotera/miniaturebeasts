// Unit test of the dice: a tag held in a buffer of character codes draws what the same string does.
// Run: node --test src/rules/dice.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice_draw_isis, dice_draw_isib, dice_draw_issi, dice_draw_iiis } from './dice.mjs';

// The reference's hash (logic/world.mjs), taking any parts: a string part is its characters, any other a whole number.
function reference_hash(...parts) {
  let hash = 2166136261 >>> 0;
  for (const part of parts) {
    if (typeof part === 'string') {
      for (let at = 0; at < part.length; at++) { hash ^= part.charCodeAt(at); hash = Math.imul(hash, 16777619); }
    } else {
      const whole = Math.floor(part) | 0;
      for (let byte = 0; byte < 4; byte++) { hash ^= (whole >>> (byte * 8)) & 255; hash = Math.imul(hash, 16777619); }
    }
    hash ^= 0x5bd1e995;
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

test('the place\'s stream seed and the wander chance are the reference\'s hashes of the same parts', () => {
  for (const [seed, cell, expedition, id, acts] of [[20, 12, 1, 7, 0], [4000000001, 319, 14, 1023, 250], [-5, 0, 2, 3, 9]]) {
    assert.equal(dice_draw_issi(seed, 'live', String(cell), expedition), reference_hash(seed, 'live', String(cell), expedition));
    assert.equal(dice_draw_iiis(seed, id, acts, 'w'), reference_hash(seed, id, acts, 'w'));
  }
});

test('a tag in a buffer gives the same draw as the string of those characters', () => {
  const buf = new Uint8Array(24);
  for (const tag of ['', 'bed', 'n12water', 'nb7', 'n1000000000third']) {
    for (let i = 0; i < tag.length; i++) buf[i] = tag.charCodeAt(i);
    assert.equal(dice_draw_isib(1, 'pick', 8, buf, tag.length), dice_draw_isis(1, 'pick', 8, tag), tag);
  }
  for (let i = 0; i < 8; i++) buf[i] = 'n12water'.charCodeAt(i);
  assert.equal(dice_draw_isib(1, 'pick', 8, buf, 8), 654416102);
});
