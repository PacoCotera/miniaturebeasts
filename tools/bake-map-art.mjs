// Bakes the pictures the map draws from the pixel desk's signed PNGs into baked/map-art.json (format 1): each piece as palette numbers of baked/walk-art.json with its width and height, 256 where a pixel is
// clear (the other art files' mark for it), and `sources`: the sha256 of each source file, so a changed source is seen. A colour that is not in the palette stops the bake: the desk's marks are drawn in the game's own colours.
//   node tools/bake-map-art.mjs <marks folder>      the folder is the desk's runs/pixel-map-marks-1/marks
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const CLEAR = 256;
// What the map draws, one line each as a step of the map adds it: the piece's name and the desk's file.
const PIECES = [
  { name: 'flag_20', file: 'reuse_flag_20.png' },
];

// The pixels of an 8-bit RGBA PNG that is not interlaced: { w, h, rgba }.
function png_read(bytes) {
  let at = 8;
  let w = 0, h = 0;
  const parts = [];
  while (at < bytes.length) {
    const len = bytes.readUInt32BE(at);
    const kind = bytes.toString('latin1', at + 4, at + 8);
    if (kind === 'IHDR') {
      w = bytes.readUInt32BE(at + 8);
      h = bytes.readUInt32BE(at + 12);
      if (bytes[at + 16] !== 8 || bytes[at + 17] !== 6 || bytes[at + 20] !== 0) throw new Error('a mark that is not an 8-bit RGBA PNG without interlace');
    } else if (kind === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = w * 4;
  const rgba = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const v = raw[y * (stride + 1) + 1 + i];
      const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
      const up = y > 0 ? rgba[(y - 1) * stride + i] : 0;
      const corner = i >= 4 && y > 0 ? rgba[(y - 1) * stride + i - 4] : 0;
      rgba[y * stride + i] = (v + png_predict(filter, left, up, corner)) & 255;
    }
  }
  return { w, h, rgba };
}

function png_predict(filter, left, up, corner) {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter === 4) {
    const p = left + up - corner;
    const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - corner);
    return pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
  }
  return 0;
}

// The piece's palette numbers: a pixel with no opacity is clear, any other is the number of its colour in the palette.
function piece_make(png, palette, name) {
  const pixels = [];
  for (let i = 0; i < png.w * png.h; i++) {
    const a = png.rgba[i * 4 + 3];
    if (a === 0) { pixels.push(CLEAR); continue; }
    const rgb = (png.rgba[i * 4] << 16) | (png.rgba[i * 4 + 1] << 8) | png.rgba[i * 4 + 2];
    const n = palette.indexOf(rgb);
    if (a !== 255 || n < 0) throw new Error(name + ': pixel ' + i + ' is not a colour of the game\'s palette');
    pixels.push(n);
  }
  return { w: png.w, h: png.h, pixels };
}

const folder = process.argv[2];
if (!folder) throw new Error('usage: node tools/bake-map-art.mjs <marks folder>');
const palette = JSON.parse(readFileSync(join(ROOT, 'baked/walk-art.json'), 'utf8')).palette;
const out = { format: 1, about: 'the pictures the map draws, palette numbers of baked/walk-art.json, 256 where clear (tools/bake-map-art.mjs, from the pixel desk\'s marks)', sources: {}, pieces: {} };
for (const p of PIECES) {
  const bytes = readFileSync(join(folder, p.file));
  out.sources[p.file] = createHash('sha256').update(bytes).digest('hex');
  out.pieces[p.name] = piece_make(png_read(bytes), palette, p.name);
}
writeFileSync(join(ROOT, 'baked/map-art.json'), JSON.stringify(out) + '\n');
console.log(PIECES.map((p) => p.name + ' ' + out.pieces[p.name].w + ' x ' + out.pieces[p.name].h + ' from ' + out.sources[p.file].slice(0, 12)).join(', '));
