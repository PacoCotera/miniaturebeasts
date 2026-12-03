// The weather's part of the game in the record and out of it (format 7): the band, the bank, the marked cells, the trip's flag and the
// anchor. Like restore.mjs and restore-dock.mjs it assigns to the game record's fields and goes through no rule. A record of format 6 has
// them at their start values (no band, no bank, nothing marked, no anchor).
import { WD_N } from '../data/weather.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';

export function load_weather(rec, g) {
  const w = g.weather;
  for (let i = 0; i < WD_N; i++) w.d[i] = rec.wx_d[i];
  w.band_on = rec.wx_band_on;
  w.band_dir = rec.wx_band_dir;
  w.band_t = rec.wx_band_t;
  w.bank_on = rec.wx_bank_on;
  w.bank_at = rec.wx_bank_at;
  for (let c = 0; c < MAP_CELLS; c++) w.marks[c] = rec.wx_marks[c];
  w.kept_n = rec.wx_kept_n;
  for (let i = 0; i < w.kept_n; i++) w.kept[i] = rec.wx_kept[i];
  w.trip = rec.wx_trip;
  w.had = rec.wx_had;
  w.anchor = rec.wx_anchor;
}

export function write_weather(rec, g) {
  const w = g.weather;
  for (let i = 0; i < WD_N; i++) rec.wx_d[i] = w.d[i];
  rec.wx_band_on = w.band_on;
  rec.wx_band_dir = w.band_dir;
  rec.wx_band_t = w.band_t;
  rec.wx_bank_on = w.bank_on;
  rec.wx_bank_at = w.bank_at;
  for (let c = 0; c < MAP_CELLS; c++) rec.wx_marks[c] = w.marks[c];
  rec.wx_kept_n = w.kept_n;
  for (let i = 0; i < w.kept_n; i++) rec.wx_kept[i] = w.kept[i];
  rec.wx_trip = w.trip;
  rec.wx_had = w.had;
  rec.wx_anchor = w.anchor;
}
