// The conditions the bottom line shows at its right end (the reference's lineWx): the storm's bolts and the way it moves, the fog's mark
// and the way it drifts, the wind of the place. Plain numbers, read from the weather's state; nothing here writes the game. Only on the map
// and in a place; the wind only in a place.
import { PHASE_MAP, PHASE_PLACE, MAP_W } from '../data/expedition.mjs';
import { WIND_NONE } from '../data/wind.mjs';
import { WD_BANK_DX } from '../data/weather.mjs';
import { weather_level, weather_bank_near } from '../state/weather.mjs';
import { wind_at } from './wind.mjs';

// lvl: the bolts 0 to 3; dir: 1 east, -1 west (the band's way); fog: 1 while a bank is near; fdir: 1 when it drifts east, else -1; wind:
// the heading or WIND_NONE.
export function conditions_new() {
  return { lvl: 0, dir: 0, fog: 0, fdir: -1, wind: WIND_NONE };
}

// part: the part of the day (status.part); seed: the game's seed.
export function conditions_fill(out, game, seed, part) {
  out.lvl = 0;
  out.dir = 0;
  out.fog = 0;
  out.fdir = -1;
  out.wind = WIND_NONE;
  if (game.phase !== PHASE_MAP && game.phase !== PHASE_PLACE) return;
  const weather = game.weather;
  out.lvl = weather_level(weather, game.cell % MAP_W);
  out.dir = weather.band_on !== 0 ? weather.band_dir : 0;
  out.fog = weather_bank_near(weather, game.acts, game.cell);
  out.fdir = out.fog !== 0 && weather.values[WD_BANK_DX] > 0 ? 1 : -1;
  if (game.phase === PHASE_PLACE) out.wind = wind_at(seed, game.cell, part);
}
