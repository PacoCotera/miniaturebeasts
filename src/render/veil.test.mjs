import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cover_table, cover_make, COVER_BYTES, COVER_STATES, EIGHTH } from './veil-cover.mjs';
import { veil_cover_load, VEIL_OK, VEIL_ERR_COVER } from './veil.mjs';

test('the table veil-cover.mjs makes is the size the pack holds (tools/art-pack.mjs puts it in the light pack)', () => {
  assert.equal(cover_table().length, COVER_BYTES);
  assert.equal(COVER_BYTES, COVER_STATES * EIGHTH * EIGHTH);
});

test('an eighth with every neighbour near is wholly near, with every neighbour far wholly far', () => {
  const out = new Uint8Array(EIGHTH * EIGHTH);
  cover_make(0, out, 0);
  assert.equal(out.reduce((a, b) => a + b, 0), 0);
  cover_make(511, out, 0);
  assert.equal(out.reduce((a, b) => a + b, 0), EIGHTH * EIGHTH);
});

test('the veil reads a cover table of the baked size and refuses another', () => {
  assert.equal(veil_cover_load(new Uint8Array(10)), VEIL_ERR_COVER);
  assert.equal(veil_cover_load(cover_table()), VEIL_OK);
});
