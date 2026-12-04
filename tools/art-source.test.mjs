// The reader of tools/art-source.mjs and the PNG decoder under it (tools/png.mjs): node --test tools/art-source.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { picture_read, table_read, manifest_read } from './art-source.mjs';
import { png_decode } from './png.mjs';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const RGBA = [255, 0, 0, 255, 0, 128, 0, 77];   // a red pixel and a half-green one at alpha 77

function chunk(kind, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([length, Buffer.from(kind, 'latin1'), data, Buffer.alloc(4)]);   // the checksum is not read
}

// A PNG of 8 bits, rows unfiltered: type 6 RGBA, or type 3 indexed with the palette and alpha `extra` gives.
function png_made(width, height, type, pixels, extra = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = type;
  const per_pixel = type === 6 ? 4 : 1;
  const raw = Buffer.alloc((width * per_pixel + 1) * height);
  const row = width * per_pixel;
  for (let y = 0; y < height; y++) Buffer.from(pixels.slice(y * row, (y + 1) * row)).copy(raw, y * (row + 1) + 1);
  const palette = type === 3 ? [chunk('PLTE', Buffer.from(extra.plte)), chunk('tRNS', Buffer.from(extra.trns))] : [];
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), ...palette, chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// A temp tree with assets/walk/: the picture `pawn.png`, the table `numbers.json`, and a manifest whose rows hold these bytes' hashes.
function tree_made(picture) {
  const root = mkdtempSync(join(tmpdir(), 'art-source-'));
  mkdirSync(join(root, 'assets', 'walk'), { recursive: true });
  const table = Buffer.from('{ "tables": { "walk/numbers": [3, 1, 2] } }');
  const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const sources = [{ name: 'walk/pawn', file: 'pawn.png', sha256: sha256(picture) },
    { name: 'walk/numbers', file: 'numbers.json', sha256: sha256(table) }];
  writeFileSync(join(root, 'assets', 'walk', 'manifest.json'), JSON.stringify({ format: 1, pack: 'walk', sources, entries: [] }));
  writeFileSync(join(root, 'assets', 'walk', 'pawn.png'), picture);
  writeFileSync(join(root, 'assets', 'walk', 'numbers.json'), table);
  return root;
}

test('png_decode: RGBA comes back as it was written', () => {
  const picture = png_decode(png_made(2, 1, 6, RGBA));
  assert.deepEqual([picture.width, picture.height], [2, 1]);
  assert.deepEqual(Array.from(picture.data), RGBA);
});

test('png_decode: an indexed picture goes through its palette and its alpha', () => {
  const picture = png_decode(png_made(2, 1, 3, [1, 0], { plte: [9, 8, 7, 1, 2, 3], trns: [10, 20] }));
  assert.deepEqual(Array.from(picture.data), [1, 2, 3, 20, 9, 8, 7, 10]);
});

test('png_decode: a file that is not a PNG is refused', () => {
  assert.throws(() => png_decode(Buffer.from('GIF89a, not a PNG')), /not a PNG/);
});

test('picture_read: a source is read by its name through its manifest', () => {
  const root = tree_made(png_made(2, 1, 6, RGBA));
  const picture = picture_read(root, 'walk/pawn');
  assert.deepEqual([picture.width, picture.height], [2, 1]);
  assert.deepEqual(Array.from(picture.data), RGBA);
  assert.deepEqual(table_read(root, 'walk/numbers').tables['walk/numbers'], [3, 1, 2]);
  assert.equal(manifest_read(root, 'walk').pack, 'walk');
  rmSync(root, { recursive: true });
});

test('picture_read: a source whose bytes changed is refused, with both hashes', () => {
  const picture = png_made(2, 1, 6, RGBA);
  const root = tree_made(picture);
  const changed = png_made(2, 1, 6, [255, 0, 1, 255, 0, 128, 0, 77]);
  writeFileSync(join(root, 'assets', 'walk', 'pawn.png'), changed);
  const was = createHash('sha256').update(picture).digest('hex');
  const now = createHash('sha256').update(changed).digest('hex');
  assert.throws(() => picture_read(root, 'walk/pawn'), (error) => error.message.includes(was) && error.message.includes(now));
  rmSync(root, { recursive: true });
});

test('picture_read: a name the manifest does not hold is refused', () => {
  const root = tree_made(png_made(2, 1, 6, RGBA));
  assert.throws(() => picture_read(root, 'walk/ghost'), /no source of that name/);
  rmSync(root, { recursive: true });
});
