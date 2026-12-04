// The colours of tools/art-colours.mjs on a made palette: node --test tools/art-colours.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { palette_of, picture_numbers } from './art-colours.mjs';

// Number 0 is nothing, 1 black-ish red, 2 green, 3 white; the rest of the 256 are empty (colour 0).
const PALETTE = palette_of([0, 0xc80000, 0x00c800, 0xffffff, ...new Array(252).fill(0)]);
const picture = (...pixels) => ({ width: pixels.length, height: 1, data: Uint8ClampedArray.from(pixels.flat()) });

test('nearest: a colour of the palette is its number', () => {
  assert.deepEqual(picture_numbers('nearest', picture([0, 200, 0, 255], [255, 255, 255, 255]), PALETTE), [2, 3]);
});

test('nearest: a colour that is not there is the nearest colour', () => {
  assert.deepEqual(picture_numbers('nearest', picture([210, 10, 10, 255], [20, 230, 20, 255]), PALETTE), [1, 2]);
});

test('nearest: a pixel under half opaque is nothing', () => {
  assert.deepEqual(picture_numbers('nearest', picture([0, 200, 0, 127], [0, 200, 0, 128]), PALETTE), [0, 2]);
});

test('nearest: the lowest number of a colour that is twice in the palette', () => {
  const twice = palette_of([0, 0x123456, 0x123456]);
  assert.deepEqual(picture_numbers('nearest', picture([0x12, 0x34, 0x56, 255]), twice), [1]);
});

test('strength: the rank of each alpha, the strongest first', () => {
  assert.deepEqual(picture_numbers('strength', picture([0, 0, 0, 100], [0, 0, 0, 0], [0, 0, 0, 170]), PALETTE), [2, 0, 1]);
});

test('strength: a shadow of three strengths is refused', () => {
  assert.throws(() => picture_numbers('strength', picture([0, 0, 0, 50], [0, 0, 0, 100], [0, 0, 0, 170]), PALETTE), /3 strengths/);
});

test('a colours word that is not built is refused and the built ones are named', () => {
  assert.throws(() => picture_numbers('exact', picture([0, 0, 0, 255]), PALETTE), /not built; the ways are nearest, strength/);
});
