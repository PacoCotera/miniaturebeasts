// The reader of the look art's pack (baked/pack/look.pack): the look view's marks (the explorer with his marker, a pod, a fruit: palette
// numbers of the walk art's palette, 256 for a clear pixel), the four wind marks (N, E, S, W: 32-bit pictures on the bottom line's ink,
// blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in). The bytes come in from the caller. A bad file comes back
// as a code (store/pack.mjs), not a throw.
import { LOOK_MARKS, LOOK_MARK_W, LOOK_MARK_H, WIND_MARK_SIZE, LOOK_ENTRY_WIND, LOOK_ENTRIES } from '../data/look.mjs';
import { WIND_DIRS } from '../data/wind.mjs';
import { PACK_LOOK } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// The marks into out; false when one is not the size the view lays it at.
function marks_read(pack, out) {
  for (let i = 0; i < LOOK_MARKS; i++) {
    const mark = pack_pic_of(pack, i, LOOK_MARK_W[i], LOOK_MARK_H[i]);
    if (mark === null) return false;
    out.mark_w[i] = mark.width;
    out.mark_h[i] = mark.height;
    out.mark.push(mark.pixels);
  }
  return true;
}

// The wind marks into out; false when one is not a 16 x 16 square.
function wind_read(pack, out) {
  for (let direction = 0; direction < WIND_DIRS; direction++) {
    const wind = piece_bgra(pack, LOOK_ENTRY_WIND + 2 * direction, WIND_MARK_SIZE, WIND_MARK_SIZE);
    if (wind === null) return false;
    out.wind.push(wind.bgra);
  }
  return true;
}

// bytes: the file. Returns { err, mark_w, mark_h, mark, wind }: a mark's size and its numbers (palette numbers), by LOOK_MARK_*; wind[d]
// the BGRA bytes of the wind mark of heading d.
export function lookart_load(bytes) {
  const out = { err: PACK_OK, mark_w: new Int32Array(LOOK_MARKS), mark_h: new Int32Array(LOOK_MARKS), mark: [], wind: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_LOOK, LOOK_ENTRIES, pack);
  if (out.err === PACK_OK && !(marks_read(pack, out) && wind_read(pack, out))) out.err = PACK_ERR_PICTURE;
  return out;
}
