// The reader of baked/map-art.json (tools/bake-map-art.mjs): the pictures the map draws, as palette numbers of the walk art's palette with
// MAPMARK_CLEAR where a pixel is clear. The bytes come in from the caller;
// a bad file comes back as an error code, not a throw (same shape as store/probeart.mjs).
import { MAPMARKS, MAPMARK_NAME, MAPMARK_CLEAR } from '../data/map.mjs';

export const MAPART_OK = 0;
export const MAPART_ERR_FORMAT = 1;
export const MAPART_ERR_PIECE = 2;

// Is the piece a w x h list of palette numbers or MAPMARK_CLEAR?
function piece_whole(p) {
  return Boolean(p && p.pixels && p.pixels.length === p.w * p.h && !p.pixels.some((v) => v < 0 || v > MAPMARK_CLEAR));
}

// rec: the parsed JSON. Returns { err, w, h, pixels }: for each mark, in the order of data/map.mjs, its width and height and w * h numbers
// (Uint16Array: a palette number, or MAPMARK_CLEAR).
export function mapart_load(rec) {
  const out = { err: MAPART_OK, w: new Int32Array(MAPMARKS), h: new Int32Array(MAPMARKS), pixels: [] };
  if (!rec || rec.format !== 1 || !rec.pieces) { out.err = MAPART_ERR_FORMAT; return out; }
  for (let i = 0; i < MAPMARKS; i++) {
    const p = rec.pieces[MAPMARK_NAME[i]];
    if (!piece_whole(p)) { out.err = MAPART_ERR_PIECE; return out; }
    out.w[i] = p.w;
    out.h[i] = p.h;
    out.pixels.push(Uint16Array.from(p.pixels));
  }
  return out;
}
