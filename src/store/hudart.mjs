// The reader of the HUD's pack (baked/pack/hud.pack): the pieces of the reference's top bar and bottom line as 32-bit pictures (blue,
// green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in). The bytes come in from the caller. A bad file comes back as
// a code (store/pack.mjs), not a throw.
import { HUD_PIECES, HUD_ENTRIES } from '../data/hud.mjs';
import { PACK_HUD } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { piece_bgra } from './piece.mjs';

// bytes: the file. Returns { err, w, h, bgra }: w and h are a number a piece, bgra a Uint8Array of w * h * 4 bytes a piece,
// both in the order of HUD_NAMES.
export function hudart_load(bytes) {
  const out = { err: PACK_OK, widths: new Int32Array(HUD_PIECES), heights: new Int32Array(HUD_PIECES), bgra: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_HUD, HUD_ENTRIES, pack);
  for (let i = 0; i < HUD_PIECES && out.err === PACK_OK; i++) {
    const piece = piece_bgra(pack, 2 * i, 0, 0);
    if (piece === null) { out.err = PACK_ERR_PICTURE; break; }
    out.widths[i] = piece.width;
    out.heights[i] = piece.height;
    out.bgra.push(piece.bgra);
  }
  return out;
}
