// The colours of tools/art-colours.mjs on a made palette: node --test tools/art-colours.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { palette_of, picture_numbers, picture_colours, picture_scaled } from './art-colours.mjs';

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

test('share: the alpha in sixteenths, every share from 0 to 16 coming back as it went in', () => {
  const alphas = Array.from({ length: 17 }, (_, share) => [0, 0, 0, Math.round((share * 255) / 16)]);
  assert.deepEqual(picture_numbers('share', picture(...alphas), PALETTE), Array.from({ length: 17 }, (_, share) => share));
});

test('strength: a shadow of three strengths is refused', () => {
  assert.throws(() => picture_numbers('strength', picture([0, 0, 0, 50], [0, 0, 0, 100], [0, 0, 0, 170]), PALETTE), /3 strengths/);
});

test('exact: a colour of the palette is its number, and one that is not there stops the bake', () => {
  assert.deepEqual(picture_numbers('exact', picture([0, 200, 0, 255], [255, 255, 255, 255]), PALETTE), [2, 3]);
  assert.throws(() => picture_numbers('exact', picture([210, 10, 10, 255]), PALETTE), /colour d20a0a is not on the palette/);
});

test('a palette whose clear is 256 has number 0 as a colour and a clear pixel is 256', () => {
  const void_first = palette_of([0x0c0a12, 0x00c800, ...new Array(254).fill(0)], 256);
  const pixels = picture([12, 10, 18, 255], [0, 200, 0, 255], [0, 0, 0, 0]);
  assert.deepEqual(picture_numbers('exact', pixels, void_first), [0, 1, 256]);
  assert.deepEqual(picture_numbers('nearest', picture([12, 10, 18, 255], [1, 190, 0, 255], [0, 0, 0, 0]), void_first), [0, 1, 256]);
});

test('own: each colour is its place in the order the colours first show, and the table is those colours opaque', () => {
  const two = picture([0, 0, 255, 255], [1, 2, 3, 255], [0, 0, 255, 255]);
  assert.deepEqual(picture_numbers('own', two), [0, 1, 0]);
  assert.deepEqual(picture_colours(two), [0xff0000ff, 0xff010203]);
});

test('own: a clear pixel is the colour 0 whatever its red, green and blue, and a half clear pixel keeps its alpha', () => {
  const three = picture([9, 9, 9, 0], [0, 0, 255, 128], [1, 2, 3, 0]);
  assert.deepEqual(picture_numbers('own', three), [0, 1, 0]);
  assert.deepEqual(picture_colours(three), [0, 0x800000ff]);
});

test('scaled: 2 doubles each pixel to the nearest one and nothing else; 1 is the picture; 3 is refused', () => {
  const two = { width: 2, height: 1, data: Uint8ClampedArray.from([1, 2, 3, 255, 4, 5, 6, 0]) };
  const doubled = picture_scaled(two, 2);
  assert.deepEqual([doubled.width, doubled.height], [4, 2]);
  const row = [1, 2, 3, 255, 1, 2, 3, 255, 4, 5, 6, 0, 4, 5, 6, 0];
  assert.deepEqual([...doubled.data], [...row, ...row]);
  assert.equal(picture_scaled(two, 1), two);
  assert.throws(() => picture_scaled(two, 3), /scale 3 is not built/);
});

test('a colours word that is not built is refused and the built ones are named', () => {
  assert.throws(() => picture_numbers('guess', picture([0, 0, 0, 255]), PALETTE), /not built; the ways are exact, nearest, own, strength/);
});
