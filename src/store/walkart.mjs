// The reader of baked/walk-art.json: the 256-colour palette the place's pictures are drawn in, and the explorer's frames. The bytes come in from the caller.
// A bad file comes back as an error code, not a throw (same shape as store/baked.mjs).
import { PAWN_FRAMES, PAWN_SIZE } from '../data/walk.mjs';

export const WALKART_OK = 0;
export const WALKART_ERR_FORMAT = 1;
export const WALKART_ERR_SIZE = 2;

// rec: the parsed JSON. Returns { err, art } where art.palette is 256 x (red, green, blue) bytes and art.pawn is PAWN_FRAMES pictures of PAWN_SIZE x PAWN_SIZE palette numbers.
export function walkart_load(rec) {
  const out = { err: WALKART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = WALKART_ERR_FORMAT; return out; }
  if (!rec.palette || rec.palette.length !== 256 || !rec.pawn || rec.pawn.frames.length !== PAWN_FRAMES) { out.err = WALKART_ERR_SIZE; return out; }
  const palette = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    palette[i * 3] = (rec.palette[i] >> 16) & 255;
    palette[i * 3 + 1] = (rec.palette[i] >> 8) & 255;
    palette[i * 3 + 2] = rec.palette[i] & 255;
  }
  const pawn = [];
  for (let f = 0; f < PAWN_FRAMES; f++) {
    if (rec.pawn.frames[f].length !== PAWN_SIZE * PAWN_SIZE) { out.err = WALKART_ERR_SIZE; return out; }
    pawn.push(Uint8Array.from(rec.pawn.frames[f]));
  }
  out.art = { palette, pawn };
  return out;
}
