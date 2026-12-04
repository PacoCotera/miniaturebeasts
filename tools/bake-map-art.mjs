// Bakes the pictures the map draws from the pixel desk's signed PNGs into baked/map-art.json (format 1): each piece as palette numbers of
// baked/walk-art.json with its width and height, 256 where a pixel is
// clear (the other art files' mark for it), and `sources`: the sha256 of each source file, so a changed source is seen. A colour that is
// not in the palette stops the bake: the desk's marks are drawn in the game's own colours.
//   node tools/bake-map-art.mjs <signed.jsonl> <marks folder> <shas.txt> [<marks folder> <shas.txt> ...]
//   the art director's mibi-art/boards/signed.jsonl, then each run of the pixel desk that made pieces: its marks folder and its shas.txt
//   (runs/pixel-map-marks-1, pixel-map-skull-1 and pixel-map-storm-arrow-1); a piece whose sha is not on the signed list stops the bake
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const CLEAR = 256;
// What the map draws, one line each as a step of the map adds it: the piece's name and the desk's file.
const PIECES = [
  { name: 'flag_20', file: 'reuse_flag_20.png' },
  { name: 'landmark_q_20', file: 'landmark_q_20.png' },
  { name: 'landmark_q_40', file: 'landmark_q_40.png' },
  { name: 'landmark_found_20', file: 'landmark_found_20.png' },
  { name: 'landmark_found_40', file: 'landmark_found_40.png' },
  { name: 'gate_20', file: 'reuse_gate_20.png' },
  { name: 'gate_40', file: 'reuse_gate_40.png' },
  { name: 'pod_20', file: 'reuse_pod_20.png' },
  { name: 'skull_20', file: 'reuse_skull_20.png' },
  { name: 'arrow_storm_E_20', file: 'arrow_storm_E_20.png' },
  { name: 'arrow_storm_W_20', file: 'arrow_storm_W_20.png' },
  { name: 'loika_seen_20', file: 'reuse_loika_last_seen_20.png' },
  { name: 'loika_seen_40', file: 'reuse_loika_last_seen_40.png' },
  { name: 'tracks_20', file: 'reuse_tracks_20.png' },
  { name: 'trodden_20', file: 'dot_trodden_20.png' },
  { name: 'trodden_40', file: 'dot_trodden_40.png' },
];

// The art director's signed list (mibi-art signed.jsonl): a piece is baked only when
// its file's sha256 is a line of it (rules.md 17).
function signed_of(path) {
  const by_sha = new Map();
  for (const line of readFileSync(path, 'utf8').split('\n')) if (line !== '') by_sha.set(JSON.parse(line).sha256, JSON.parse(line));
  return by_sha;
}

// The desk's own list of the shas of its marks (runs/pixel-map-marks-1/shas.txt: the first 12 letters of each sha and the file).
function shas_of(path) {
  const by_file = new Map();
  for (const line of readFileSync(path, 'utf8').split('\n')) if (line !== '')
    by_file.set(line.split(' ')[1].replace('marks/', ''), line.split(' ')[0]);
  return by_file;
}

// The pixels of an 8-bit RGBA PNG that is not interlaced: { w, h, rgba }.
function png_read(bytes) {
  let at = 8;
  let width = 0, height = 0;
  const parts = [];
  while (at < bytes.length) {
    const len = bytes.readUInt32BE(at);
    const kind = bytes.toString('latin1', at + 4, at + 8);
    if (kind === 'IHDR') {
      width = bytes.readUInt32BE(at + 8);
      height = bytes.readUInt32BE(at + 12);
      if (bytes[at + 16] !== 8 || bytes[at + 17] !== 6 || bytes[at + 20] !== 0)
        throw new Error('a mark that is not an 8-bit RGBA PNG without interlace');
    } else if (kind === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const rgba = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const value = raw[y * (stride + 1) + 1 + i];
      const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
      const up = y > 0 ? rgba[(y - 1) * stride + i] : 0;
      const corner = i >= 4 && y > 0 ? rgba[(y - 1) * stride + i - 4] : 0;
      rgba[y * stride + i] = (value + png_predict(filter, left, up, corner)) & 255;
    }
  }
  return { w: width, h: height, rgba };
}

function png_predict(filter, left, up, corner) {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter === 4) {
    const predicted = left + up - corner;
    const pa = Math.abs(predicted - left), pb = Math.abs(predicted - up), pc = Math.abs(predicted - corner);
    return pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
  }
  return 0;
}

// The piece's palette numbers: a pixel with no opacity is clear, any other is the number of its colour in the palette.
function piece_make(png, palette, name) {
  const pixels = [];
  for (let i = 0; i < png.w * png.h; i++) {
    const alpha = png.rgba[i * 4 + 3];
    if (alpha === 0) { pixels.push(CLEAR); continue; }
    const rgb = (png.rgba[i * 4] << 16) | (png.rgba[i * 4 + 1] << 8) | png.rgba[i * 4 + 2];
    const index = palette.indexOf(rgb);
    if (alpha !== 255 || index < 0) throw new Error(name + ': pixel ' + i + ' is not a colour of the game\'s palette');
    pixels.push(index);
  }
  return { w: png.w, h: png.h, pixels };
}

const [signed_path, ...runs] = process.argv.slice(2);
if (!signed_path || runs.length === 0 || runs.length % 2 !== 0) {
  throw new Error('usage: node tools/bake-map-art.mjs <signed.jsonl> <marks folder> <shas.txt> [<marks folder> <shas.txt> ...]');
}
const palette = JSON.parse(readFileSync(join(ROOT, 'baked/walk-art.json'), 'utf8')).palette;
const out = { format: 1,
  about: 'the pictures the map draws, palette numbers of baked/walk-art.json, 256 where clear (tools/bake-map-art.mjs, '
    + 'from the pixel desk\'s marks)', sources: {}, pieces: {} };
const signed = signed_of(signed_path);
const folders = [];
const listed = new Map();
for (let i = 0; i < runs.length; i += 2) {
  folders.push(runs[i]);
  for (const [file, sha] of shas_of(runs[i + 1])) listed.set(file, sha);
}
for (const piece of PIECES) {
  const folder = folders.find((dir) => existsSync(join(dir, piece.file)));
  if (!folder) throw new Error(piece.file + ' is in none of the marks folders given');
  const bytes = readFileSync(join(folder, piece.file));
  out.sources[piece.file] = createHash('sha256').update(bytes).digest('hex');
  const line = signed.get(out.sources[piece.file]);
  if (!line) throw new Error(piece.file + ' (sha ' + out.sources[piece.file] + ') is not on the art director\'s signed list: not baked');
  if (!out.sources[piece.file].startsWith(listed.get(piece.file)))
    console.log(piece.file + ': sha ' + out.sources[piece.file].slice(0, 12) + ' is not the one in shas.txt (' + listed.get(piece.file)
    + '); the signed list holds it as ' + line.slot + ' (' + line.id + ')');
  out.pieces[piece.name] = piece_make(png_read(bytes), palette, piece.name);
}
writeFileSync(join(ROOT, 'baked/map-art.json'), JSON.stringify(out) + '\n');
console.log(PIECES.map((piece) => piece.name + ' ' + out.pieces[piece.name].w + ' x ' + out.pieces[piece.name].h + ' from '
  + out.sources[piece.file].slice(0, 12)).join(', '));
