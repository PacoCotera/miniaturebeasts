// The reader of baked/weather-art.json (parity/bake-weather-art.mjs): the rain streak, the bolt in two colours, the fog's mark (pictures of palette numbers, 0 where nothing is drawn) and the six puffs'
// share maps (sixteenths a pixel). The bytes come in from the caller; a bad file comes back as an error code, not a throw.
import {
  WEATHER_ENTRY_RAIN, WEATHER_ENTRY_BOLT_YELLOW, WEATHER_ENTRY_BOLT_CREAM, WEATHER_ENTRY_FOG_MARK, WEATHER_ENTRY_PUFF_TONE,
  WEATHER_ENTRY_PUFF, WEATHER_ENTRIES,
} from '../data/weather.mjs';
import { PACK_WEATHER } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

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

// The same from the pack (baked/pack/weather.pack): bytes is the file. Returns { err, rain, bolt_yellow, bolt_cream, fog_mark, puff_tone,
// puffs } as weatherart_load does.
export function weatherart_from_pack(bytes) {
  const out = { err: PACK_OK, rain: null, bolt_yellow: null, bolt_cream: null, fog_mark: null, puff_tone: 0, puffs: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_WEATHER, WEATHER_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  out.rain = pack_pic_of(pack, WEATHER_ENTRY_RAIN, 0, 0);
  out.bolt_yellow = pack_pic_of(pack, WEATHER_ENTRY_BOLT_YELLOW, 0, 0);
  out.bolt_cream = pack_pic_of(pack, WEATHER_ENTRY_BOLT_CREAM, 0, 0);
  out.fog_mark = pack_pic_of(pack, WEATHER_ENTRY_FOG_MARK, 0, 0);
  const tone = pack_table_of(pack, WEATHER_ENTRY_PUFF_TONE, 1);
  for (let i = 0; i < PUFF_N; i++) {
    const puff = pack_pic_of(pack, WEATHER_ENTRY_PUFF + i, 0, 0);
    out.puffs.push(puff === null ? null : { w: puff.w, h: puff.h, share: puff.pixels });
  }
  const pictures = [out.rain, out.bolt_yellow, out.bolt_cream, out.fog_mark];
  if (tone === null || out.puffs.includes(null) || pictures.includes(null)) out.err = PACK_ERR_PICTURE;
  else out.puff_tone = tone[0];
  return out;
}
