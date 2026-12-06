// The reader of an art pack (docs/art-format.md): the bytes come in from the caller (the page fetches the file, a test reads it from disk,
// the device has it in flash); nothing here touches a file or the page. A file that is not whole comes back as a code, never a throw, and
// the numbers it hands out are typed arrays over the file's own bytes: nothing is copied.
// Byte order: the typed arrays read in the machine's own order and every machine this runs on is little-endian. `format` is read through a
// 2-byte array, so on any other machine it is not 1 and the file is refused.
import {
  PACK_MAGIC, PACK_FORMAT, PACK_HEADER, PACK_AT_FORMAT, PACK_AT_FAMILY, PACK_AT_ENTRY_N, PACK_AT_BYTES, PACK_ENTRY, PACK_E_AT, PACK_E_N,
  PACK_E_WIDE, PACK_E_KIND, PACK_E_W, PACK_E_H, PACK_E_DX, PACK_E_DY, PACK_KIND_TABLE, PACK_KIND_PICTURE,
} from '../data/pack-file.mjs';

export const PACK_OK = 0;
export const PACK_ERR_FORMAT = 1;     // not a pack of this format: another magic, format or byte order
export const PACK_ERR_FAMILY = 2;     // a pack of another family than the one asked for
export const PACK_ERR_SIZE = 3;       // not the length its header says, or an entry lies outside the file or is not what its kind says
export const PACK_ERR_ALIGN = 4;      // the bytes do not start on a multiple of 4 in their buffer
export const PACK_ERR_ENTRY = 5;      // there is no such entry, or it is not of the kind asked for
export const PACK_ERR_PICTURE = 6;    // a family's entry is not the size its data/ file says: the one code a family's loader adds

// The record, made once: with ok 0 nothing in it may be read.
export function pack_new() {
  return { ok: 0, family: 0, entry_n: 0, bytes: new Uint8Array(0) };
}

function number_at(bytes, at, length) {
  let value = 0;
  for (let i = length - 1; i >= 0; i--) value = value * 256 + bytes[at + i];
  return value;
}

function head_check(bytes, family) {
  if (bytes === null || bytes.length < PACK_HEADER) return PACK_ERR_SIZE;
  if ((bytes.byteOffset & 3) !== 0) return PACK_ERR_ALIGN;
  for (let i = 0; i < PACK_MAGIC.length; i++) if (bytes[i] !== PACK_MAGIC[i]) return PACK_ERR_FORMAT;
  if (new Uint16Array(bytes.buffer, bytes.byteOffset + PACK_AT_FORMAT, 1)[0] !== PACK_FORMAT) return PACK_ERR_FORMAT;
  if (number_at(bytes, PACK_AT_FAMILY, 2) !== family) return PACK_ERR_FAMILY;
  if (number_at(bytes, PACK_AT_BYTES, 4) !== bytes.length) return PACK_ERR_SIZE;
  return PACK_OK;
}

// Does the entry's row say a whole entry: a width of 1, 2 or 4, a kind, a picture's size, its numbers inside the file on a multiple of 4?
function entry_ok(bytes, i) {
  const row = PACK_HEADER + PACK_ENTRY * i;
  const at = number_at(bytes, row + PACK_E_AT, 4);
  const count = number_at(bytes, row + PACK_E_N, 4);
  const wide = bytes[row + PACK_E_WIDE];
  const kind = bytes[row + PACK_E_KIND];
  if (wide !== 1 && wide !== 2 && wide !== 4) return 0;
  if ((at & 3) !== 0 || at + count * wide > bytes.length) return 0;
  if (kind === PACK_KIND_PICTURE) {
    return count === number_at(bytes, row + PACK_E_W, 2) * number_at(bytes, row + PACK_E_H, 2) && count > 0 ? 1 : 0;
  }
  return kind === PACK_KIND_TABLE ? 1 : 0;
}

// Looks at the pack in `bytes` (which must start on a multiple of 4 in their buffer and stay as they are while `out` is used) and fills out
// with it. Returns PACK_OK, or a PACK_ERR_ code with out.ok 0. family: the PACK_* the caller reads.
export function pack_open(bytes, family, out) {
  out.ok = 0;
  const code = head_check(bytes, family);
  if (code !== PACK_OK) return code;
  const entry_n = number_at(bytes, PACK_AT_ENTRY_N, 2);
  if (PACK_HEADER + PACK_ENTRY * entry_n > bytes.length) return PACK_ERR_SIZE;
  for (let i = 0; i < entry_n; i++) if (entry_ok(bytes, i) === 0) return PACK_ERR_SIZE;
  out.family = family;
  out.entry_n = entry_n;
  out.bytes = bytes;
  out.ok = 1;
  return PACK_OK;
}

// pack_open for a family that names every entry it reads: a pack with another number of entries is PACK_ERR_SIZE.
export function pack_open_n(bytes, family, entry_n, out) {
  const code = pack_open(bytes, family, out);
  if (code === PACK_OK && out.entry_n !== entry_n) { out.ok = 0; return PACK_ERR_SIZE; }
  return code;
}

function signed16(bytes, at) {
  const value = number_at(bytes, at, 2);
  return value > 32767 ? value - 65536 : value;
}

// The entry's numbers as a typed array over the file's bytes (Uint8Array, Uint16Array or Uint32Array by the entry's width), or null when
// there is no such entry. A picture's numbers are a table's too.
export function pack_table(pack, id) {
  if (pack.ok === 0 || id < 0 || id >= pack.entry_n) return null;
  const row = PACK_HEADER + PACK_ENTRY * id;
  const at = pack.bytes.byteOffset + number_at(pack.bytes, row + PACK_E_AT, 4);
  const count = number_at(pack.bytes, row + PACK_E_N, 4);
  const wide = pack.bytes[row + PACK_E_WIDE];
  if (wide === 1) return new Uint8Array(pack.bytes.buffer, at, count);
  return wide === 2 ? new Uint16Array(pack.bytes.buffer, at, count) : new Uint32Array(pack.bytes.buffer, at, count);
}

// Fills `out` ({ width, height, dx, dy, pixels }) with the picture of entry `id`: its size, where the page lays it in its box and its
// numbers, row by row. Returns PACK_OK, or PACK_ERR_ENTRY when there is no such entry or it is a table.
export function pack_pic(pack, id, out) {
  if (pack.ok === 0 || id < 0 || id >= pack.entry_n) return PACK_ERR_ENTRY;
  const row = PACK_HEADER + PACK_ENTRY * id;
  if (pack.bytes[row + PACK_E_KIND] !== PACK_KIND_PICTURE) return PACK_ERR_ENTRY;
  out.width = number_at(pack.bytes, row + PACK_E_W, 2);
  out.height = number_at(pack.bytes, row + PACK_E_H, 2);
  out.dx = signed16(pack.bytes, row + PACK_E_DX);
  out.dy = signed16(pack.bytes, row + PACK_E_DY);
  out.pixels = pack_table(pack, id);
  return PACK_OK;
}

// What a family's loader asks of an entry it names: the picture of entry `id` as a new record { width, height, dx, dy, pixels }, or null
// when it is not a picture of w x h (0 where any size will do).
export function pack_pic_of(pack, id, width, height) {
  const pic = { width: 0, height: 0, dx: 0, dy: 0, pixels: null };
  if (pack_pic(pack, id, pic) !== PACK_OK) return null;
  return (width === 0 || pic.width === width) && (height === 0 || pic.height === height) ? pic : null;
}

// The table of entry `id` when it holds n numbers, else null.
export function pack_table_of(pack, id, count) {
  const table = pack_table(pack, id);
  return table !== null && table.length === count ? table : null;
}
