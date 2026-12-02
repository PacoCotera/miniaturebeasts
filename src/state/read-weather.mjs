// What the weather says, read only (the reference's stormCovers, stormLull, stormOff, stormRain, stormPeak, stormLevel, fogActive, inFog and fogNear). The rules of later parts and the screens call these;
// nothing here writes. A column is a map column 0 to MAP_W - 1; a cell is a realm cell; `acts` is the expedition's action count (g.cr_acts).
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import {
  BAND_W, RAIN_OFF, PEAK_OFF, LULL_CLOCK, LULL_FROM, LEVEL_NEAR, LEVEL_PEAK, LEVEL_RAIN, LEVEL_COVERED, BANK_RADIUS, BANK_NEAR,
  WD_BAND_X, WD_BANK_X, WD_BANK_Y,
} from '../data/weather.mjs';

// The band covers the column: its west edge is left of the column's east edge and its east edge right of the column's west edge.
export function weather_covers(w, col) {
  const x = w.d[WD_BAND_X];
  return w.band_on !== 0 && col + 1 > x && col < x + BAND_W;
}

// Under the band it rains in spells: the last three of every twelve actions of its clock are quiet.
export function weather_lull(w) {
  return w.band_on !== 0 && w.band_t % LULL_CLOCK >= LULL_FROM;
}

// How far the column's centre is from the band's centre (99 with no band).
function off_of(w, col) {
  if (w.band_on === 0) return 99;
  return Math.abs(col + 0.5 - (w.d[WD_BAND_X] + BAND_W / 2));
}

export function weather_rain(w, col) {
  return off_of(w, col) < RAIN_OFF && !weather_lull(w);
}

export function weather_peak(w, col) {
  return off_of(w, col) < PEAK_OFF;
}

// The bolts on the bottom line at his column: 3 at the peak, 2 in rain, 1 under the band's edge, in a lull or while its leading edge is under four columns away, else 0.
export function weather_level(w, col) {
  if (w.band_on === 0) return 0;
  if (weather_rain(w, col)) return weather_peak(w, col) ? LEVEL_PEAK : LEVEL_RAIN;
  if (weather_covers(w, col)) return LEVEL_COVERED;
  const x = w.d[WD_BAND_X];
  const gap = w.band_dir > 0 ? col - (x + BAND_W) : x - (col + 1);
  return gap < LEVEL_NEAR ? LEVEL_COVERED : 0;
}

// The bank has started: this expedition has one and its action is reached.
export function weather_bank_active(w, acts) {
  return w.bank_on !== 0 && acts >= w.bank_at;
}

// The cell's centre is nearer the bank's centre than its radius.
export function weather_in_bank(w, acts, cell) {
  if (!weather_bank_active(w, acts)) return 0;
  const cx = cell % MAP_W;
  const cy = (cell / MAP_W) | 0;
  return Math.hypot(cx + 0.5 - w.d[WD_BANK_X], cy + 0.5 - w.d[WD_BANK_Y]) < BANK_RADIUS ? 1 : 0;
}

// Any cell of the 5 x 5 square round the cell is in the bank.
export function weather_bank_near(w, acts, cell) {
  if (!weather_bank_active(w, acts)) return 0;
  const px = cell % MAP_W;
  const py = (cell / MAP_W) | 0;
  for (let dy = -BANK_NEAR; dy <= BANK_NEAR; dy++) {
    for (let dx = -BANK_NEAR; dx <= BANK_NEAR; dx++) {
      const x = px + dx;
      const y = py + dy;
      if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && weather_in_bank(w, acts, y * MAP_W + x)) return 1;
    }
  }
  return 0;
}
