// The PNG writer: node --test tools/png-encode.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { png_encode } from './png-encode.mjs';
import { png_decode } from './png.mjs';

test('a picture written is the picture read back, clear pixels and all', () => {
  const data = Uint8Array.from([255, 0, 0, 255, 0, 0, 0, 0, 1, 2, 3, 128, 9, 8, 7, 255, 0, 255, 0, 255, 5, 5, 5, 255]);
  const back = png_decode(png_encode(3, 2, data));
  assert.deepEqual([back.width, back.height], [3, 2]);
  assert.deepEqual(Array.from(back.data), Array.from(data));
});
