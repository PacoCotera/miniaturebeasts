// The weather inside the one game record (state/game.mjs holds it as g.weather): the storm band, the fog bank, the cells the flashes marked
// for the turn, the trip's flag, whether the expedition had a storm, and the cell the last expedition ended on (the reference's
// S.ui.lastPos, which the next band is laid from). The reads at the end of the file (the reference's stormCovers, stormLull, stormRain,
// stormPeak, stormLevel, fogActive, inFog, fogNear) write nothing. A note names the setter rules call; the file's own copy, clear and load
// functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. The band's x and the bank's x, y, dx and
// dy are doubles (one Float64Array): see DECISIONS.md. Everything else is whole.
import { MAP_CELLS, MAP_W, MAP_H } from '../data/expedition.mjs';
import {
  WD_N, WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY,
  BAND_W, RAIN_OFF, PEAK_OFF, LULL_CLOCK, LULL_FROM, LEVEL_NEAR, LEVEL_PEAK, LEVEL_RAIN, LEVEL_COVERED, BANK_RADIUS, BANK_NEAR,
} from '../data/weather.mjs';

export function weather_new() {
  return {
    // writer: weather_band_set, weather_band_move, weather_bank_set, weather_bank_move. The band's x, then the bank's x, y, dx, dy.
    d: new Float64Array(WD_N),
    band_on: 0,                     // writer: weather_band_set, weather_band_gone. 1 while the band is on the map.
    band_dir: 0,                    // writer: weather_band_set. 1 moving east, -1 moving west.
    band_t: 0,                      // writer: weather_band_set, weather_band_move. The band's own clock, in actions.
    bank_on: 0,                     // writer: weather_bank_set, weather_clear. 1 when this expedition has a bank.
    bank_at: 0,                     // writer: weather_bank_set. The action it starts at.
    marks: new Uint8Array(MAP_CELLS),   // writer: weather_mark, weather_marks_clear. 1 where a flash marked the cell for the turn.
    // writer: weather_keep, weather_marks_clear, restore-weather. The cells an earlier end of the day kept, in the order the turn visits
    // them first (the reference's day.pend.storm).
    kept: new Int16Array(MAP_CELLS),
    kept_n: 0,                      // writer: weather_keep, weather_marks_clear, restore-weather. How many of kept are in use.
    trip: 0,                        // writer: weather_trip_set, weather_clear. 1 once the band was over the Probe on an action.
    had: 0,                         // writer: weather_band_set, weather_clear. 1 when the expedition set out with a band.
    anchor: -1,                     // writer: weather_set_anchor. The cell the last expedition ended on, -1 before any.
  };
}

// A new expedition: no band, no bank, no trip flag. The anchor stays, and so do the marks: they wait for the world turn, which spends them
// (the reference keeps them in the day's pending list across expeditions).
export function weather_clear(w) {
  w.d.fill(0);
  w.band_on = 0;
  w.band_dir = 0;
  w.band_t = 0;
  w.bank_on = 0;
  w.bank_at = 0;
  w.trip = 0;
  w.had = 0;
}

// The band is laid: west edge x, going `dir`, its clock at t. The expedition had a storm.
export function weather_band_set(w, x, dir, t) {
  w.d[WD_BAND_X] = x;
  w.band_on = 1;
  w.band_dir = dir;
  w.band_t = t;
  w.had = 1;
}

// One action of the band: the west edge moves by `step` (already signed) and the clock goes up one.
export function weather_band_move(w, step) {
  w.d[WD_BAND_X] += step;
  w.band_t += 1;
}

export function weather_band_gone(w) {
  w.band_on = 0;
}

export function weather_bank_set(w, x, y, dx, dy, at) {
  w.d[WD_BANK_X] = x;
  w.d[WD_BANK_Y] = y;
  w.d[WD_BANK_DX] = dx;
  w.d[WD_BANK_DY] = dy;
  w.bank_on = 1;
  w.bank_at = at;
}

// The bank drifts: its centre to (x, y), already kept inside the map.
export function weather_bank_move(w, x, y) {
  w.d[WD_BANK_X] = x;
  w.d[WD_BANK_Y] = y;
}

export function weather_mark(w, cell) {
  w.marks[cell] = 1;
}

export function weather_marks_clear(w) {
  w.marks.fill(0);
  w.kept_n = 0;
}

// An expedition ends and the day goes on (the reference's endExpedition: day.pend.storm = the kept cells, then the expedition's own in
// rising cell order, each once): the marked cells not kept yet are added.
export function weather_keep(w) {
  for (let c = 0; c < MAP_CELLS; c++) {
    if (w.marks[c] === 0) continue;
    let at = 0;
    while (at < w.kept_n && w.kept[at] !== c) at++;
    if (at === w.kept_n) {
      w.kept[at] = c;
      w.kept_n += 1;
    }
  }
}

export function weather_trip_set(w) {
  w.trip = 1;
}

export function weather_set_anchor(w, cell) {
  w.anchor = cell;
}

// The band covers the column: its west edge is left of the column's east edge and its east edge right of the column's west edge.
export function weather_covers(w, col) {
  return weather_band_covers(w.band_on, w.d[WD_BAND_X], col);
}

// The same test on the band as the map reads it (weather_band_read): one notion of a covered column for the rules and the picture.
export function weather_band_covers(on, x, col) {
  return on !== 0 && col + 1 > x && col < x + BAND_W;
}

// The band as the map reads it, in `out` ({ on, x, dir, heading }): is there one, its west edge in columns (the double the game keeps) and
// the way it moves. heading is 1: the band is the game's, and the map shows where it is going.
export function weather_band_read(weather, out) {
  out.on = weather.band_on;
  out.x = weather.d[WD_BAND_X];
  out.dir = weather.band_dir;
  out.heading = 1;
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

// The bolts on the bottom line at his column: 3 at the peak, 2 in rain, 1 under the band's edge, in a lull or while its leading edge is
// under four columns away, else 0.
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
