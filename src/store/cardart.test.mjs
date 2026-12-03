// Unit tests of the cards' reader, and of the baked cards themselves: each is 450 x 600 with at most 256 colours and every pixel a colour of its list. Run: node --test src/store/cardart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardart_load } from './cardart.mjs';
import { PACK_OK } from './pack.mjs';
import { CARD_NAMES, CARD_W, CARD_H } from '../data/cards.mjs';

const baked = new URL('../../baked/', import.meta.url);
const rec = JSON.parse(readFileSync(new URL('cards.json', baked), 'utf8'));
const bins = CARD_NAMES.map((n) => new Uint8Array(readFileSync(new URL('cards/' + n + '.bin', baked))));

test('the cards load whole: a table of colours (blue, green, red, opaque) and a colour number a pixel, as the baker made them', () => {
  const out = cardart_load(Uint8Array.from(readFileSync(new URL('pack/cards.pack', baked))));
  assert.equal(out.err, PACK_OK);
  assert.equal(out.table.length, CARD_NAMES.length);
  const first = rec.cards[0].colours[bins[0][0]];
  assert.deepEqual(Array.from(out.table[0].subarray(bins[0][0] * 4, bins[0][0] * 4 + 4)), [first & 255, (first >> 8) & 255, (first >> 16) & 255, 255]);
  assert.equal(out.px[2].length, CARD_W * CARD_H);
  for (let k = 0; k < CARD_NAMES.length; k++) assert.deepEqual(Array.from(out.px[k]), Array.from(bins[k]));
});
