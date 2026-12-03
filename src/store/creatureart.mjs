// The reader of baked/creature-art.json: the wild Loika's pictures (palette numbers of the walk art's palette, 0 clear) and the colours of them the palette lacked, which it puts on the palette at the numbers
// the baker found free. The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/walkart.mjs).
import { LOIKA_FRAMES, LOIKA_SIZE } from '../data/creatures.mjs';

export const CREATUREART_OK = 0;
const CREATUREART_ERR_FORMAT = 1;
const CREATUREART_ERR_SIZE = 2;

// rec: the parsed JSON; palette: the walk art's 768 bytes (red, green, blue for each of 256), to which the extra colours are written. Returns { err, art }: art.loika is LOIKA_FRAMES pictures of
// LOIKA_SIZE x LOIKA_SIZE palette numbers: idle, then the two step frames; art.loika_top the first row of her that is drawn, the higher of her two idle frames' (the name tag's place above her); art.dusk and art.night are the tables the page draws a wild one through at those hours (256 numbers each, made for the Loika's colours).
export function creatureart_load(rec, palette) {
  const out = { err: CREATUREART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = CREATUREART_ERR_FORMAT; return out; }
  if (!rec.loika || rec.loika.frames.length !== LOIKA_FRAMES || !rec.palette_extra) { out.err = CREATUREART_ERR_SIZE; return out; }
  const loika = [];
  for (let f = 0; f < LOIKA_FRAMES; f++) {
    if (rec.loika.frames[f].length !== LOIKA_SIZE * LOIKA_SIZE) { out.err = CREATUREART_ERR_SIZE; return out; }
    loika.push(Uint8Array.from(rec.loika.frames[f]));
  }
  for (let i = 0; i < rec.palette_extra.length; i++) {
    const e = rec.palette_extra[i];
    if (e.index < 1 || e.index > 255) { out.err = CREATUREART_ERR_SIZE; return out; }
    palette[e.index * 3] = (e.colour >> 16) & 255;
    palette[e.index * 3 + 1] = (e.colour >> 8) & 255;
    palette[e.index * 3 + 2] = e.colour & 255;
  }
  if (!rec.tables || rec.tables.dusk.length !== 256 || rec.tables.night.length !== 256) { out.err = CREATUREART_ERR_SIZE; return out; }
  if (!Number.isInteger(rec.loika.top) || rec.loika.top < 0 || rec.loika.top > LOIKA_SIZE) { out.err = CREATUREART_ERR_SIZE; return out; }
  out.art = { loika: loika, loika_top: rec.loika.top, dusk: Uint8Array.from(rec.tables.dusk), night: Uint8Array.from(rec.tables.night) };
  return out;
}
