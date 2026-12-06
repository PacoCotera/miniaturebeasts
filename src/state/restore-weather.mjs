// The weather's part of the game in the record and out of it (format 7): the band, the bank, the marked cells, the trip's flag and the
// anchor. Like restore.mjs and restore-dock.mjs it assigns to the game record's fields and goes through no rule. A record of format 6 has
// them at their start values (no band, no bank, nothing marked, no anchor).
import { WD_N } from '../data/weather.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

export function load_weather(rec, game) {
  const weather = game.weather;
  for (let i = 0; i < WD_N; i++) weather.values[i] = rec.wx_d[i];
  weather.band_on = rec.wx_band_on;
  weather.band_dir = rec.wx_band_dir;
  weather.band_t = rec.wx_band_t;
  weather.bank_on = rec.wx_bank_on;
  weather.bank_at = rec.wx_bank_at;
  for (let cell = 0; cell < MAP_CELLS; cell++) weather.marks[cell] = rec.wx_marks[cell];
  weather.kept_n = rec.wx_kept_n;
  for (let i = 0; i < weather.kept_n; i++) weather.kept[i] = rec.wx_kept[i];
  for (let cell = 0; cell < MAP_CELLS; cell++) weather.trail[cell] = rec.wx_trail[cell];
  weather.trip = rec.wx_trip;
  weather.had = rec.wx_had;
  weather.anchor = rec.wx_anchor;
  weather.last_storm = rec.wx_last_storm;
}

export function write_weather(rec, game) {
  const weather = game.weather;
  for (let i = 0; i < WD_N; i++) rec.wx_d[i] = weather.values[i];
  rec.wx_band_on = weather.band_on;
  rec.wx_band_dir = weather.band_dir;
  rec.wx_band_t = weather.band_t;
  rec.wx_bank_on = weather.bank_on;
  rec.wx_bank_at = weather.bank_at;
  for (let cell = 0; cell < MAP_CELLS; cell++) rec.wx_marks[cell] = weather.marks[cell];
  rec.wx_kept_n = weather.kept_n;
  for (let i = 0; i < weather.kept_n; i++) rec.wx_kept[i] = weather.kept[i];
  for (let cell = 0; cell < MAP_CELLS; cell++) rec.wx_trail[cell] = weather.trail[cell];
  rec.wx_trip = weather.trip;
  rec.wx_had = weather.had;
  rec.wx_anchor = weather.anchor;
  rec.wx_last_storm = weather.last_storm;
}
