// The reader of baked/look-art.json: the look view's marks (the explorer with his marker, a pod, a fruit: palette numbers of baked/walk-art.json, LOOKART_NOTHING for a clear pixel) and the four wind marks
// (N, E, S, W: 32-bit pictures on the bottom line's ink, blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in). The bytes come in from the caller. A bad file comes back as an
// error code, not a throw (same shape as store/hudart.mjs).
import {
  LOOK_MARKS, LOOK_MARK_W, LOOK_MARK_H, WIND_MARK_SIZE, FOG_RUNS, FOG_RUN_W, FOG_RUN_H, FOG_CORNER, LOOK_ENTRY_WIND, LOOK_ENTRY_FOG_RUN,
  LOOK_ENTRY_FOG_OUTER, LOOK_ENTRY_FOG_INNER, LOOK_ENTRIES,
} from '../data/look.mjs';
import { WIND_DIRS } from '../data/wind.mjs';
import { piece_bgra } from './hudart.mjs';
import { PACK_LOOK } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra as piece_bgra_of } from './piece.mjs';

export const LOOKART_OK = 0;
const LOOKART_ERR_FORMAT = 1;
const LOOKART_ERR_MARK = 2;
const LOOKART_ERR_WIND = 3;
const LOOKART_ERR_FOG = 4;
export const LOOKART_NOTHING = 256;

const MARK_NAMES = ['you', 'pod', 'fruit', 'charge', 'warm', 'dew', 'tuft'];   // in the order of data/look.mjs LOOK_MARK_*

// The marks of the file into out.mark (a Uint16Array of palette numbers each) and out.mark_w / mark_h; false when one is not the size the view lays it at.
function marks_read(rec, out) {
  for (let i = 0; i < LOOK_MARKS; i++) {
    const m = rec.marks[MARK_NAMES[i]];
    if (!m || m.w !== LOOK_MARK_W[i] || m.h !== LOOK_MARK_H[i] || m.pixels.length !== m.w * m.h) return false;
    out.mark_w[i] = m.w;
    out.mark_h[i] = m.h;
    out.mark.push(Uint16Array.from(m.pixels));
  }
  return true;
}

// One wind mark as bytes (blue, green, red, alpha), or null when it is not a 16 x 16 square.
function wind_read(p) {
  if (!p || p.w !== WIND_MARK_SIZE || p.h !== WIND_MARK_SIZE || p.px.length !== p.w * p.h) return null;
  return piece_bgra(p);
}

// One piece of the dark's soft edge as { w, h, bits }, or null when it is not the size wanted.
function fog_read(p, w, h) {
  if (!p || p.w !== w || p.h !== h || p.bits.length !== w * h) return null;
  return { w, h, bits: Uint8Array.from(p.bits) };
}

// The soft edge's pieces: the three strips, the outer corner and the inner corner; false when one is missing.
function fog_all(rec, out) {
  if (!rec.fog || !rec.fog.runs || rec.fog.runs.length !== FOG_RUNS) return false;
  const runs = rec.fog.runs.map((p) => fog_read(p, FOG_RUN_W, FOG_RUN_H));
  const outer = fog_read(rec.fog.outer, FOG_CORNER, FOG_CORNER);
  const inner = fog_read(rec.fog.inner, FOG_CORNER, FOG_CORNER);
  if (runs.includes(null) || outer === null || inner === null) return false;
  out.fog = { runs, outer, inner };
  return true;
}

// rec: the parsed JSON. Returns { err, mark_w, mark_h, mark, wind, fog }: a mark's size and its Uint16Array of palette numbers, by LOOK_MARK_*; wind[d] the BGRA bytes of the wind mark of heading d; fog the pieces of
// the dark's soft edge, { runs: [3 pieces], outer, inner }, a piece { w, h, bits } (1 where it paints the dark).
export function lookart_load(rec) {
  const out = { err: LOOKART_OK, mark_w: new Int32Array(LOOK_MARKS), mark_h: new Int32Array(LOOK_MARKS), mark: [], wind: [], fog: null };
  if (!rec || rec.format !== 1 || !rec.marks || !rec.wind || rec.wind.length !== WIND_DIRS) { out.err = LOOKART_ERR_FORMAT; return out; }
  if (!marks_read(rec, out)) { out.err = LOOKART_ERR_MARK; return out; }
  if (!fog_all(rec, out)) { out.err = LOOKART_ERR_FOG; return out; }
  for (let d = 0; d < WIND_DIRS; d++) {
    const bytes = wind_read(rec.wind[d]);
    if (bytes === null) { out.err = LOOKART_ERR_WIND; return out; }
    out.wind.push(bytes);
  }
  return out;
}

// The marks, the wind marks and the soft edge's pieces of the pack into out; PACK_OK or PACK_ERR_PICTURE.
function pack_read(pack, out) {
  for (let i = 0; i < LOOK_MARKS; i++) {
    const mark = pack_pic_of(pack, i, LOOK_MARK_W[i], LOOK_MARK_H[i]);
    if (mark === null) return PACK_ERR_PICTURE;
    out.mark_w[i] = mark.w;
    out.mark_h[i] = mark.h;
    out.mark.push(mark.pixels);
  }
  for (let d = 0; d < WIND_DIRS; d++) {
    const wind = piece_bgra_of(pack, LOOK_ENTRY_WIND + 2 * d, WIND_MARK_SIZE, WIND_MARK_SIZE);
    if (wind === null) return PACK_ERR_PICTURE;
    out.wind.push(wind.bgra);
  }
  const runs = [];
  for (let i = 0; i < FOG_RUNS; i++) runs.push(pack_pic_of(pack, LOOK_ENTRY_FOG_RUN + i, FOG_RUN_W, FOG_RUN_H));
  const outer = pack_pic_of(pack, LOOK_ENTRY_FOG_OUTER, FOG_CORNER, FOG_CORNER);
  const inner = pack_pic_of(pack, LOOK_ENTRY_FOG_INNER, FOG_CORNER, FOG_CORNER);
  if (runs.includes(null) || outer === null || inner === null) return PACK_ERR_PICTURE;
  out.fog = { runs: runs.map(fog_piece), outer: fog_piece(outer), inner: fog_piece(inner) };
  return PACK_OK;
}

function fog_piece(pic) {
  return { w: pic.w, h: pic.h, bits: pic.pixels };
}

// The same from the pack (baked/pack/look.pack): bytes is the file. Returns { err, mark_w, mark_h, mark, wind, fog } as lookart_load does.
export function lookart_from_pack(bytes) {
  const out = { err: PACK_OK, mark_w: new Int32Array(LOOK_MARKS), mark_h: new Int32Array(LOOK_MARKS), mark: [], wind: [], fog: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_LOOK, LOOK_ENTRIES, pack);
  if (out.err === PACK_OK) out.err = pack_read(pack, out);
  return out;
}
