// The reader of baked/hud-art.json: the pieces of the reference's top bar and bottom line as 32-bit pictures (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in).
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/walkart.mjs).
import { HUD_PIECES, HUD_NAMES } from '../data/hud.mjs';

export const HUDART_OK = 0;
export const HUDART_ERR_FORMAT = 1;
export const HUDART_ERR_PIECE = 2;

// A piece of a baked file ({ w, h, colours, px }: a colour list and a colour number a pixel) as its bytes, or null when it is short of pixels.
export function piece_bgra(p) {
  if (!p || p.px.length !== p.w * p.h) return null;
  const bytes = new Uint8Array(p.w * p.h * 4);
  for (let k = 0; k < p.px.length; k++) {
    const c = p.colours[p.px[k]];
    bytes[k * 4] = c & 255;
    bytes[k * 4 + 1] = (c >> 8) & 255;
    bytes[k * 4 + 2] = (c >> 16) & 255;
    bytes[k * 4 + 3] = 255;
  }
  return bytes;
}

// rec: the parsed JSON. Returns { err, w, h, bgra }: w and h are a number a piece, bgra a Uint8Array of w * h * 4 bytes a piece, both in the order of HUD_NAMES.
export function hudart_load(rec) {
  const out = { err: HUDART_OK, w: new Int32Array(HUD_PIECES), h: new Int32Array(HUD_PIECES), bgra: [] };
  if (!rec || rec.format !== 1 || !rec.pieces) { out.err = HUDART_ERR_FORMAT; return out; }
  for (let i = 0; i < HUD_PIECES; i++) {
    const p = rec.pieces[HUD_NAMES[i]];
    const bytes = piece_bgra(p);
    if (bytes === null) { out.err = HUDART_ERR_PIECE; return out; }
    out.w[i] = p.w;
    out.h[i] = p.h;
    out.bgra.push(bytes);
  }
  return out;
}
