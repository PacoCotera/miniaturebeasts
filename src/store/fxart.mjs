// The reader of baked/fx-art.json: the find glint and the three supplies' icons (Energy, Data, Essence: the order of data/hold.mjs MAT_*) as palette numbers of baked/walk-art.json, FXART_NOTHING for a clear pixel.
// A bad file comes back as an error code, not a throw (same shape as store/lookart.mjs).
import { MAT_COUNT } from '../data/hold.mjs';
import { FX_NOTHING } from '../data/effects.mjs';

export const FXART_OK = 0;
export const FXART_ERR_FORMAT = 1;
export const FXART_ERR_SIZE = 2;
export const FXART_NOTHING = FX_NOTHING;

function pic_load(p) {
  if (!p || p.w <= 0 || p.h <= 0 || !p.pixels || p.pixels.length !== p.w * p.h) return null;
  return { w: p.w, h: p.h, pixels: Uint16Array.from(p.pixels) };
}

// rec: the parsed JSON. Returns { err, glint, icon } with glint and icon[k] a { w, h, pixels }.
export function fxart_load(rec) {
  const out = { err: FXART_OK, glint: null, icon: [] };
  if (!rec || rec.format !== 1 || !rec.icons || rec.icons.length !== MAT_COUNT) { out.err = FXART_ERR_FORMAT; return out; }
  out.glint = pic_load(rec.glint);
  for (let k = 0; k < MAT_COUNT; k++) out.icon.push(pic_load(rec.icons[k]));
  if (out.glint === null || out.icon.includes(null)) out.err = FXART_ERR_SIZE;
  return out;
}
