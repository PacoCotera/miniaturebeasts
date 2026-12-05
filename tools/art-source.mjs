// The way a pack tool reads a source: by its name, through its pack's manifest (docs/assets.md). The name's first part is the pack; the
// source's row in assets/<pack>/manifest.json gives the file, and the file's sha256 must be the row's: bytes that changed throw, with both
// hashes, and nothing is built from them. A picture is decoded by tools/png.mjs, the one PNG reader here; a table source is JSON.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { png_decode } from './png.mjs';
import { png_encode } from './png-encode.mjs';

// The manifest of a pack: { format, pack, sources, entries }.
export function manifest_read(root, pack) {
  return JSON.parse(readFileSync(join(root, 'assets', pack, 'manifest.json'), 'utf8'));
}

// The manifest's text as the files hold it: the header, then a row a line.
function manifest_text(manifest) {
  const lines = (rows) => rows.map((row) => JSON.stringify(row)).join(',\n');
  const sources = manifest.sources.length === 0 ? '[],' : '[\n' + lines(manifest.sources) + '\n],';
  return '{ "format": 1, "pack": "' + manifest.pack + '", "sources": ' + sources + '\n"entries": [\n' + lines(manifest.entries) + '\n] }\n';
}

// The bytes of a baker's output: a picture { width, height, data } is a PNG, `text` is text, `bytes` are bytes as they are.
function made_bytes({ picture, text, bytes }) {
  if (picture !== undefined) return png_encode(picture.width, picture.height, picture.data);
  return bytes ?? Buffer.from(text);
}

// A baker's output saved as sources of `pack`: each { row, picture } (a picture { width, height, data }, saved as `<name>.png`),
// { row, text } (a table source, `<name>.json`) or { row, bytes, file } (bytes as they are, in `file`) is written to assets/<pack>/, and
// its row (the file and its sha256 set from the bytes) takes the place of the manifest's row of that name, or is added at the end of the
// sources.
export function sources_write(root, pack, made) {
  const manifest = manifest_read(root, pack);
  for (const one of made) {
    const { row, picture } = one;
    const bytes = made_bytes(one);
    const file = one.file ?? row.name.slice(pack.length + 1) + (picture === undefined ? '.json' : '.png');
    writeFileSync(join(root, 'assets', pack, file), bytes);
    const whole = { name: row.name, file, sha256: createHash('sha256').update(bytes).digest('hex'), ...row };
    const at = manifest.sources.findIndex((one) => one.name === row.name);
    if (at < 0) manifest.sources.push(whole); else manifest.sources[at] = whole;
  }
  writeFileSync(join(root, 'assets', pack, 'manifest.json'), manifest_text(manifest));
}

// The bytes of the source `name` ('pack/name') as its row says they are.
function source_bytes(root, name) {
  const pack = name.slice(0, name.indexOf('/'));
  const row = manifest_read(root, pack).sources.find((one) => one.name === name);
  if (row === undefined) throw new Error(name + ': no source of that name in assets/' + pack + '/manifest.json');
  const bytes = readFileSync(join(root, 'assets', pack, row.file));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== row.sha256) throw new Error(name + ': assets/' + pack + '/' + row.file + ' is ' + sha256 + ', its row says ' + row.sha256);
  return bytes;
}

// A source that is bytes (an atlas of the tile set), as they are.
export function bytes_read(root, name) {
  return Uint8Array.from(source_bytes(root, name));
}

// A picture source as { width, height, data } (RGBA).
export function picture_read(root, name) {
  return png_decode(source_bytes(root, name));
}

// A table source: its JSON.
export function table_read(root, name) {
  return JSON.parse(source_bytes(root, name).toString('utf8'));
}
