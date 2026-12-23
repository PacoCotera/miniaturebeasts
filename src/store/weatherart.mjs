// The reader of the weather art's pack (baked/pack/weather.pack, parity/bake-weather-art.mjs): the rain streak, the bolt in two colours,
// the fog's mark (pictures of palette numbers, 0 where nothing is drawn) and the six puffs' share maps (sixteenths a pixel). The bytes come
// in from the caller; a bad file comes back as a code (store/pack.mjs), not a throw.
import {
  PUFF_N, WEATHER_ENTRY_RAIN, WEATHER_ENTRY_BOLT_YELLOW, WEATHER_ENTRY_BOLT_CREAM, WEATHER_ENTRY_FOG_MARK, WEATHER_ENTRY_PUFF_TONE,
  WEATHER_ENTRY_PUFF, WEATHER_ENTRY_FOG_DUSK, WEATHER_ENTRY_FOG_NIGHT, WEATHER_ENTRY_STORM_DUSK, WEATHER_ENTRIES, STORM_DUSK_SEA,
} from '../data/weather.mjs';
import { PACK_WEATHER } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, rain, bolt_yellow, bolt_cream, fog_mark, puff_tones (the puff's number by day, at dusk, at night),
// fog_dusk, fog_night and storm_dusk (256 numbers each), puffs: [{ w, h, share }] x PUFF_N }.
export function weatherart_load(bytes) {
  const out = { err: PACK_OK, rain: null, bolt_yellow: null, bolt_cream: null, fog_mark: null,
    puff_tones: null, fog_dusk: null, fog_night: null, storm_dusk: null, puffs: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_WEATHER, WEATHER_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  out.rain = pack_pic_of(pack, WEATHER_ENTRY_RAIN, 0, 0);
  out.bolt_yellow = pack_pic_of(pack, WEATHER_ENTRY_BOLT_YELLOW, 0, 0);
  out.bolt_cream = pack_pic_of(pack, WEATHER_ENTRY_BOLT_CREAM, 0, 0);
  out.fog_mark = pack_pic_of(pack, WEATHER_ENTRY_FOG_MARK, 0, 0);
  const tone = pack_table_of(pack, WEATHER_ENTRY_PUFF_TONE, 3);
  for (let i = 0; i < PUFF_N; i++) {
    const puff = pack_pic_of(pack, WEATHER_ENTRY_PUFF + i, 0, 0);
    out.puffs.push(puff === null ? null : { width: puff.width, height: puff.height, share: puff.pixels });
  }
  out.fog_dusk = pack_table_of(pack, WEATHER_ENTRY_FOG_DUSK, 256);
  out.fog_night = pack_table_of(pack, WEATHER_ENTRY_FOG_NIGHT, 256);
  const storm_dusk = pack_table_of(pack, WEATHER_ENTRY_STORM_DUSK, 256);
  if (storm_dusk !== null) {   // art's whole table, the deep sea's answers on it
    out.storm_dusk = Uint8Array.from(storm_dusk);
    for (let i = 0; i < STORM_DUSK_SEA.length; i += 2) out.storm_dusk[STORM_DUSK_SEA[i]] = STORM_DUSK_SEA[i + 1];
  }
  const pictures = [out.rain, out.bolt_yellow, out.bolt_cream, out.fog_mark];
  const fogs = [tone, out.fog_dusk, out.fog_night, out.storm_dusk];
  if (fogs.includes(null) || out.puffs.includes(null) || pictures.includes(null)) out.err = PACK_ERR_PICTURE;
  else out.puff_tones = tone;
  return out;
}
