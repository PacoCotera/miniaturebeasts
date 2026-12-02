// The reader of baked/weather-art.json (parity/bake-weather-art.mjs): the rain streak, the bolt in two colours, the fog's mark (pictures of palette numbers, 0 where nothing is drawn) and the six puffs'
// share maps (sixteenths a pixel). The bytes come in from the caller; a bad file comes back as an error code, not a throw.
export const WEATHERART_OK = 0;
export const WEATHERART_ERR_FORMAT = 1;
export const WEATHERART_ERR_PIC = 2;
export const WEATHERART_ERR_PUFF = 3;

export const PUFF_N = 6;

function pic_load(rec) {
  if (!rec || !(rec.w > 0) || !(rec.h > 0) || !rec.pixels || rec.pixels.length !== rec.w * rec.h) return null;
  return { w: rec.w, h: rec.h, dx: rec.dx, dy: rec.dy, pixels: Uint8Array.from(rec.pixels) };
}

function puff_load(rec) {
  if (!rec || !(rec.w > 0) || !(rec.h > 0) || !rec.share || rec.share.length !== rec.w * rec.h) return null;
  return { w: rec.w, h: rec.h, share: Uint8Array.from(rec.share) };
}

// { err, rain, bolt_yellow, bolt_cream, fog_mark, puff_tone, puffs: [{ w, h, share }] x PUFF_N }
export function weatherart_load(rec) {
  const out = { err: WEATHERART_OK, rain: null, bolt_yellow: null, bolt_cream: null, fog_mark: null, puff_tone: 0, puffs: [] };
  if (!rec || rec.format !== 1) { out.err = WEATHERART_ERR_FORMAT; return out; }
  out.rain = pic_load(rec.rain);
  out.bolt_yellow = pic_load(rec.bolt_yellow);
  out.bolt_cream = pic_load(rec.bolt_cream);
  out.fog_mark = pic_load(rec.fog_mark);
  if (out.rain === null || out.bolt_yellow === null || out.bolt_cream === null || out.fog_mark === null) { out.err = WEATHERART_ERR_PIC; return out; }
  out.puff_tone = rec.puff_tone;
  if (!rec.puffs || rec.puffs.length !== PUFF_N) { out.err = WEATHERART_ERR_PUFF; return out; }
  for (let i = 0; i < PUFF_N; i++) {
    const p = puff_load(rec.puffs[i]);
    if (p === null) { out.err = WEATHERART_ERR_PUFF; return out; }
    out.puffs.push(p);
  }
  return out;
}
