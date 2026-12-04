// The tile of a map mark made clear: node --test tools/mapmark-tile.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapmark_tile_cleared } from './mapmark-tile.mjs';

const TILE = { fill: 2, frame: 3, clear: 256 };
// A piece from lines of digits (a colour number each) and dots (clear).
const rows = (...lines) => ({
  w: lines[0].length, h: lines.length, pixels: lines.join('').split('').map((char) => (char === '.' ? 256 : Number(char))),
});
// The piece's lines again, a dot where a pixel is clear.
const shown = (piece) => Array.from({ length: piece.h }, (unused, line) => piece.pixels.slice(line * piece.w, (line + 1) * piece.w)
  .map((colour) => (colour === 256 ? '.' : colour)).join(''));

test('the fill and the corner frame round an icon are cleared, the icon stays', () => {
  const piece = rows('32222', '25552', '25752', '25552', '23223');
  assert.deepEqual(shown(mapmark_tile_cleared(piece, TILE)), ['.....', '.555.', '.575.', '.555.', '.....']);
});

test('fill and frame colours inside the icon are kept where the tile does not reach them', () => {
  const piece = rows('222222', '255552', '253352', '255552', '222222');
  assert.deepEqual(shown(mapmark_tile_cleared(piece, TILE)), ['......', '.5555.', '.5335.', '.5555.', '......']);
});

test('a frame ring along the edge is cleared with the fill inside it', () => {
  const piece = rows('33333', '32223', '32523', '32223', '33333');
  assert.deepEqual(shown(mapmark_tile_cleared(piece, TILE)), ['.....', '.....', '..5..', '.....', '.....']);
});

test('a piece with no tile is as it was, and the piece given is not changed', () => {
  const piece = rows('.55.', '5555', '.55.');
  const before = piece.pixels.slice();
  assert.deepEqual(mapmark_tile_cleared(piece, TILE).pixels, before);
  assert.deepEqual(piece.pixels, before);
});
