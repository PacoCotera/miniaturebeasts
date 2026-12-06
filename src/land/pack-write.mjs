// An art pack's bytes made from its entries (docs/art-format.md). Pure: entries in, bytes out, no file touched, a code back and never a
// throw. It is in land/ because the Station writes the seed's packs with this same function later (docs/place-format-3.md, 'The seed's
// other files'); tools/art-pack.mjs is its first caller, with the bakers' pictures.
// An entry is { kind, wide, w, h, dx, dy, numbers }: kind PACK_KIND_TABLE (w, h, dx, dy 0) or PACK_KIND_PICTURE (w * h numbers, row by
// row), wide the bytes a number (1, 2 or 4) and numbers any list of whole numbers that fit that width.
import {
  PACK_MAGIC, PACK_FORMAT, PACK_HEADER, PACK_AT_FORMAT, PACK_AT_FAMILY, PACK_AT_ENTRY_N, PACK_AT_BYTES, PACK_ENTRY, PACK_E_AT, PACK_E_N,
  PACK_E_WIDE, PACK_E_KIND, PACK_E_W, PACK_E_H, PACK_E_DX, PACK_E_DY, PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_FAMILIES,
} from '../data/pack-file.mjs';

export const PACK_WRITE_OK = 0;
export const PACK_WRITE_ERR_ENTRY = 1;    // a kind, width or size that is not the format's, or a table that carries a picture's fields
export const PACK_WRITE_ERR_NUMBER = 2;   // a number is not whole or does not fit its entry's width
export const PACK_WRITE_ERR_ROOM = 3;     // the family is not a PACK_*, over 65,535 entries, or `out` is shorter than pack_size

const ENTRY_MAX = 65535;

function padded(n) {
  return (n + 3) & ~3;
}

// The bytes the pack will take: the header, the directory and each entry's numbers padded to a multiple of 4.
export function pack_size(entries) {
  let bytes = PACK_HEADER + PACK_ENTRY * entries.length;
  for (let i = 0; i < entries.length; i++) bytes += padded(entries[i].numbers.length * entries[i].wide);
  return bytes;
}

function put(out, at, bytes, value) {
  for (let i = 0; i < bytes; i++) out[at + i] = (value >>> (8 * i)) & 0xff;
}

function int16(v) {
  return Number.isInteger(v) && v >= -32768 && v <= 32767 ? 1 : 0;
}

function side_ok(v) {
  return Number.isInteger(v) && v > 0 && v <= 65535 ? 1 : 0;
}

function picture_ok(e) {
  return side_ok(e.w) === 1 && side_ok(e.h) === 1 && e.numbers.length === e.w * e.h ? 1 : 0;
}

function table_ok(e) {
  return (e.w | e.h | e.dx | e.dy) === 0 ? 1 : 0;
}

function shape_ok(e) {
  if (int16(e.dx) === 0 || int16(e.dy) === 0 || ![1, 2, 4].includes(e.wide)) return 0;
  if (e.kind === PACK_KIND_PICTURE) return picture_ok(e);
  return e.kind === PACK_KIND_TABLE ? table_ok(e) : 0;
}

// One entry's directory row and its numbers; returns PACK_WRITE_OK or the code of the number that does not fit.
function entry_put(out, row, at, e) {
  put(out, row + PACK_E_AT, 4, at);
  put(out, row + PACK_E_N, 4, e.numbers.length);
  out[row + PACK_E_WIDE] = e.wide;
  out[row + PACK_E_KIND] = e.kind;
  put(out, row + PACK_E_W, 2, e.w);
  put(out, row + PACK_E_H, 2, e.h);
  put(out, row + PACK_E_DX, 2, e.dx);
  put(out, row + PACK_E_DY, 2, e.dy);
  const top = e.wide === 4 ? 4294967295 : (1 << (8 * e.wide)) - 1;
  for (let k = 0; k < e.numbers.length; k++) {
    const v = e.numbers[k];
    if (!Number.isInteger(v) || v < 0 || v > top) return PACK_WRITE_ERR_NUMBER;
    put(out, at + k * e.wide, e.wide, v);
  }
  return PACK_WRITE_OK;
}

// Writes the pack of `family` (one of PACK_*) made of `entries`, in order, into `out` (a Uint8Array of at least pack_size(entries) bytes;
// the bytes are cleared first, so the padding is 0). Returns PACK_WRITE_OK or a PACK_WRITE_ERR_ code; after an error `out` is not a pack.
export function pack_write(family, entries, out) {
  if (family < 1 || family > PACK_FAMILIES || entries.length > ENTRY_MAX || out.length < pack_size(entries)) return PACK_WRITE_ERR_ROOM;
  for (let i = 0; i < entries.length; i++) if (shape_ok(entries[i]) === 0) return PACK_WRITE_ERR_ENTRY;
  const bytes = pack_size(entries);
  out.fill(0, 0, bytes);
  out.set(PACK_MAGIC, 0);
  put(out, PACK_AT_FORMAT, 2, PACK_FORMAT);
  put(out, PACK_AT_FAMILY, 2, family);
  put(out, PACK_AT_ENTRY_N, 2, entries.length);
  put(out, PACK_AT_BYTES, 4, bytes);
  let at = PACK_HEADER + PACK_ENTRY * entries.length;
  for (let i = 0; i < entries.length; i++) {
    const code = entry_put(out, PACK_HEADER + PACK_ENTRY * i, at, entries[i]);
    if (code !== PACK_WRITE_OK) return code;
    at += padded(entries[i].numbers.length * entries[i].wide);
  }
  return PACK_WRITE_OK;
}
