// Unit tests of the cards' reader, and of the baked cards themselves: each is 450 x 600 and every pixel is a colour of its table. That the
// pack is the pictures of assets/cards/ is the proof of tools/art-pack.mjs --check. Run: node --test src/store/cardart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardart_load } from './cardart.mjs';
import { PACK_OK } from './pack.mjs';
import { CARD_NAMES, CARD_W, CARD_H } from '../data/cards.mjs';

const baked = new URL('../../baked/', import.meta.url);
const TABLE_ALPHA = 3;   // a colour of the table is blue, green, red, alpha: alpha 255 for one the card holds, 0 for a place it does not

test('the cards load whole: a table of colours (blue, green, red, opaque) and a colour number a pixel, each one the card holds', () => {
  const out = cardart_load(Uint8Array.from(readFileSync(new URL('pack/cards.pack', baked))));
  assert.equal(out.err, PACK_OK);
  assert.equal(out.table.length, CARD_NAMES.length);
  for (let k = 0; k < CARD_NAMES.length; k++) {
    assert.equal(out.px[k].length, CARD_W * CARD_H);
    assert.ok(out.px[k].every((number) => out.table[k][number * 4 + TABLE_ALPHA] === 255), CARD_NAMES[k] + ': a pixel has no colour');
  }
});
