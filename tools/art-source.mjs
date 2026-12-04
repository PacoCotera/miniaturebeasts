// The way a pack tool reads a source: by its name, through its pack's manifest (docs/assets.md). The name's first part is the pack; the
// source's row in assets/<pack>/manifest.json gives the file, and the file's sha256 must be the row's: bytes that changed throw, with both
// hashes, and nothing is built from them. A picture is decoded by tools/png.mjs, the one PNG reader here; a table source is JSON.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { png_decode } from './png.mjs';

// The manifest of a pack: { format, pack, sources, entries }.
export function manifest_read(root, pack) {
  return JSON.parse(readFileSync(join(root, 'assets', pack, 'manifest.json'), 'utf8'));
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

// A picture source as { width, height, data } (RGBA).
export function picture_read(root, name) {
  return png_decode(source_bytes(root, name));
}

// A table source: its JSON.
export function table_read(root, name) {
  return JSON.parse(source_bytes(root, name).toString('utf8'));
}
