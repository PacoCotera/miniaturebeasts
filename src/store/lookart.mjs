// The reader of the look art's pack (baked/pack/look.pack): the look view's marks (the explorer with his marker, a pod, a fruit: palette
// numbers of the walk art's palette, 256 for a clear pixel), the four wind marks (N, E, S, W: 32-bit pictures on the bottom line's ink,
// blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) and the pieces of the dark's soft edge. The bytes come in
// from the caller. A bad file comes back as a code (store/pack.mjs), not a throw.
import {
  LOOK_MARKS, LOOK_MARK_W, LOOK_MARK_H, WIND_MARK_SIZE, FOG_RUNS, FOG_RUN_W, FOG_RUN_H, FOG_CORNER, LOOK_ENTRY_WIND, LOOK_ENTRY_FOG_RUN,
  LOOK_ENTRY_FOG_OUTER, LOOK_ENTRY_FOG_INNER, LOOK_ENTRIES,
} from '../data/look.mjs';
import { WIND_DIRS } from '../data/wind.mjs';
import { PACK_LOOK } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// One piece of the dark's soft edge as { w, h, bits } (1 where it paints the dark).
function fog_piece(pic) {
  return { w: pic.w, h: pic.h, bits: pic.pixels };
}

// The marks into out; false when one is not the size the view lays it at.
function marks_read(pack, out) {
  for (let i = 0; i < LOOK_MARKS; i++) {
    const mark = pack_pic_of(pack, i, LOOK_MARK_W[i], LOOK_MARK_H[i]);
    if (mark === null) return false;
    out.mark_w[i] = mark.w;
    out.mark_h[i] = mark.h;
    out.mark.push(mark.pixels);
  }
  return true;
}

// The wind marks into out; false when one is not a 16 x 16 square.
function wind_read(pack, out) {
  for (let d = 0; d < WIND_DIRS; d++) {
    const wind = piece_bgra(pack, LOOK_ENTRY_WIND + 2 * d, WIND_MARK_SIZE, WIND_MARK_SIZE);
    if (wind === null) return false;
    out.wind.push(wind.bgra);
  }
  return true;
}

// The soft edge's pieces: the three strips, the outer corner and the inner corner; false when one is not the size wanted.
function fog_read(pack, out) {
  const runs = [];
  for (let i = 0; i < FOG_RUNS; i++) runs.push(pack_pic_of(pack, LOOK_ENTRY_FOG_RUN + i, FOG_RUN_W, FOG_RUN_H));
  const outer = pack_pic_of(pack, LOOK_ENTRY_FOG_OUTER, FOG_CORNER, FOG_CORNER);
  const inner = pack_pic_of(pack, LOOK_ENTRY_FOG_INNER, FOG_CORNER, FOG_CORNER);
  if (runs.includes(null) || outer === null || inner === null) return false;
  out.fog = { runs: runs.map(fog_piece), outer: fog_piece(outer), inner: fog_piece(inner) };
  return true;
}

// bytes: the file. Returns { err, mark_w, mark_h, mark, wind, fog }: a mark's size and its numbers (palette numbers), by LOOK_MARK_*;
// wind[d] the BGRA bytes of the wind mark of heading d; fog the pieces of the dark's soft edge, { runs: [3 pieces], outer, inner }, a piece
// { w, h, bits }.
export function lookart_load(bytes) {
  const out = { err: PACK_OK, mark_w: new Int32Array(LOOK_MARKS), mark_h: new Int32Array(LOOK_MARKS), mark: [], wind: [], fog: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_LOOK, LOOK_ENTRIES, pack);
  if (out.err === PACK_OK && !(marks_read(pack, out) && wind_read(pack, out) && fog_read(pack, out))) out.err = PACK_ERR_PICTURE;
  return out;
}
