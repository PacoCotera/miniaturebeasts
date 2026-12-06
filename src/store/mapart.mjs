// The reader of the map marks' pack (baked/pack/mapmarks.pack, made by tools/art-pack.mjs): the pictures the map draws, as palette numbers
// of the walk art's palette with MAPMARK_CLEAR where a pixel is clear; entry i is the piece of code i (data/map.mjs). The bytes come in
// from the caller; a bad file comes back as a code (store/pack.mjs), not a throw.
import { MAPPIECES, MAPMARK_CLEAR } from '../data/map.mjs';
import { PACK_MAPMARKS } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, w, h, pixels }: for each mark, in the order of data/map.mjs, its width and height and w * h
// numbers (a palette number, or MAPMARK_CLEAR).
export function mapart_load(bytes) {
  const out = { err: PACK_OK, widths: new Int32Array(MAPPIECES), heights: new Int32Array(MAPPIECES), pixels: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_MAPMARKS, MAPPIECES, pack);
  for (let i = 0; i < MAPPIECES && out.err === PACK_OK; i++) {
    const mark = pack_pic_of(pack, i, 0, 0);
    if (mark === null || mark.pixels.some((value) => value > MAPMARK_CLEAR)) { out.err = PACK_ERR_PICTURE; break; }
    out.widths[i] = mark.width;
    out.heights[i] = mark.height;
    out.pixels.push(mark.pixels);
  }
  return out;
}
