// The reader of baked/hud-art.json: the pieces of the reference's top bar and bottom line as 32-bit pictures (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in).
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/walkart.mjs).
import { HUD_PIECES, HUD_NAMES, HUD_ENTRIES } from '../data/hud.mjs';
import { PACK_HUD } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra as piece_bgra_of } from './piece.mjs';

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

// The same from the pack (baked/pack/hud.pack): bytes is the file. Returns { err, w, h, bgra } as hudart_load does.
export function hudart_from_pack(bytes) {
  const out = { err: PACK_OK, w: new Int32Array(HUD_PIECES), h: new Int32Array(HUD_PIECES), bgra: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_HUD, HUD_ENTRIES, pack);
  for (let i = 0; i < HUD_PIECES && out.err === PACK_OK; i++) {
    const piece = piece_bgra_of(pack, 2 * i, 0, 0);
    if (piece === null) { out.err = PACK_ERR_PICTURE; break; }
    out.w[i] = piece.w;
    out.h[i] = piece.h;
    out.bgra.push(piece.bgra);
  }
  return out;
}
