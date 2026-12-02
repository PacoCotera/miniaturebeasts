// Unit tests of the cards' reader, and of the baked cards themselves: each is 450 x 600 with at most 256 colours and every pixel a colour of its list. Run: node --test src/store/cardart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardart_load, CARDART_OK, CARDART_ERR_FORMAT, CARDART_ERR_CARD } from './cardart.mjs';
import { CARD_NAMES, CARD_W, CARD_H } from '../data/cards.mjs';

const baked = new URL('../../baked/', import.meta.url);
const rec = JSON.parse(readFileSync(new URL('cards.json', baked), 'utf8'));
const bins = CARD_NAMES.map((n) => new Uint8Array(readFileSync(new URL('cards/' + n + '.bin', baked))));

test('the baked cards load whole: a table of colours (blue, green, red, opaque) and a colour number a pixel', () => {
  const out = cardart_load(rec, bins);
  assert.equal(out.err, CARDART_OK);
  assert.equal(out.table.length, CARD_NAMES.length);
  const first = rec.cards[0].colours[bins[0][0]];
  assert.deepEqual(Array.from(out.table[0].subarray(bins[0][0] * 4, bins[0][0] * 4 + 4)), [first & 255, (first >> 8) & 255, (first >> 16) & 255, 255]);
  assert.equal(out.px[2].length, CARD_W * CARD_H);
});

test('a card with a pixel past its colours, a wrong size or a wrong count is refused', () => {
  const bad = bins.map((b) => Uint8Array.from(b));
  bad[1][5] = 255;
  assert.equal(cardart_load(rec, bad).err, CARDART_ERR_CARD);
  assert.equal(cardart_load(rec, [bins[0], bins[1], bins[2].subarray(1)]).err, CARDART_ERR_CARD);
  assert.equal(cardart_load(rec, bins.slice(0, 2)).err, CARDART_ERR_FORMAT);
  assert.equal(cardart_load({ ...rec, w: 449 }, bins).err, CARDART_ERR_FORMAT);
  assert.equal(cardart_load(null, bins).err, CARDART_ERR_FORMAT);
});
