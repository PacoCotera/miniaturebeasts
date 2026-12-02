// The reader of baked/probe-art.json (parity/bake-probe-art.py): the Probe's sign tiles, her cut on her page and the six pictures of the part of day, as 32-bit pictures in the order of data/probe-tiles.mjs
// PIECE_NAME. The bytes come in from the caller; a bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { PIECE_COUNT, PIECE_NAME } from '../data/probe-tiles.mjs';
import { piece_bgra } from './hudart.mjs';

export const PROBEART_OK = 0;
export const PROBEART_ERR_FORMAT = 1;
export const PROBEART_ERR_PIECE = 2;

// rec: the parsed JSON. Returns { err, w, h, bgra }: a width and a height for each piece, bgra a Uint8Array of w * h * 4 bytes (blue, green, red, opaque) for each.
export function probeart_load(rec) {
  const out = { err: PROBEART_OK, w: new Int32Array(PIECE_COUNT), h: new Int32Array(PIECE_COUNT), bgra: [] };
  if (!rec || rec.format !== 1 || !rec.pieces) { out.err = PROBEART_ERR_FORMAT; return out; }
  for (let i = 0; i < PIECE_COUNT; i++) {
    const p = rec.pieces[PIECE_NAME[i]];
    const bytes = piece_bgra(p);
    if (bytes === null) { out.err = PROBEART_ERR_PIECE; return out; }
    out.w[i] = p.w;
    out.h[i] = p.h;
    out.bgra.push(bytes);
  }
  return out;
}
