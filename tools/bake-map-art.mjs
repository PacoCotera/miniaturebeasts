// Bakes the pictures the map draws from the pixel desk's signed PNGs into baked/map-art.json (format 1): each piece as palette numbers of
// assets/walk/palette.json with its width and height, 256 where a pixel is
// clear (the other art files' mark for it), and `sources`: the sha256 of each source file, so a changed source is seen. A colour that is
// not in the palette stops the bake: the desk's marks are drawn in the game's own colours.
//   node tools/bake-map-art.mjs <signed.jsonl> <marks folder> <shas.txt> [<marks folder> <shas.txt> ...]
//   the art director's mibi-art/boards/signed.jsonl, then each run of the pixel desk that made pieces: its marks folder and its shas.txt
//   (runs/pixel-map-marks-1, pixel-map-skull-1 and pixel-map-storm-arrow-1); a piece whose sha is not on the signed list stops the bake
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { png_decode } from './png.mjs';
import { table_read } from './art-source.mjs';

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

// The piece's palette numbers: a pixel with no opacity is clear, any other is the number of its colour in the palette.
function piece_make(png, palette, name) {
  const pixels = [];
  for (let i = 0; i < png.width * png.height; i++) {
    const alpha = png.data[i * 4 + 3];
    if (alpha === 0) { pixels.push(CLEAR); continue; }
    const rgb = (png.data[i * 4] << 16) | (png.data[i * 4 + 1] << 8) | png.data[i * 4 + 2];
    const index = palette.indexOf(rgb);
    if (alpha !== 255 || index < 0) throw new Error(name + ': pixel ' + i + ' is not a colour of the game\'s palette');
    pixels.push(index);
  }
  return { w: png.width, h: png.height, pixels };
}

const [signed_path, ...runs] = process.argv.slice(2);
if (!signed_path || runs.length === 0 || runs.length % 2 !== 0) {
  throw new Error('usage: node tools/bake-map-art.mjs <signed.jsonl> <marks folder> <shas.txt> [<marks folder> <shas.txt> ...]');
}
const palette = table_read(ROOT, 'walk/palette').tables['walk/palette'];
const out = { format: 1,
  about: 'the pictures the map draws, palette numbers of assets/walk/palette.json, 256 where clear (tools/bake-map-art.mjs, '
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
  out.pieces[piece.name] = piece_make(png_decode(bytes), palette, piece.name);
}
writeFileSync(join(ROOT, 'baked/map-art.json'), JSON.stringify(out) + '\n');
console.log(PIECES.map((piece) => piece.name + ' ' + out.pieces[piece.name].w + ' x ' + out.pieces[piece.name].h + ' from '
  + out.sources[piece.file].slice(0, 12)).join(', '));
