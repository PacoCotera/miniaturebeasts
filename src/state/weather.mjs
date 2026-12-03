// The weather inside the one game record (state/game.mjs holds it as g.weather): the storm band, the fog bank, the cells the flashes marked for the turn, the trip's flag, whether the expedition had a storm,
// and the cell the last expedition ended on (the reference's S.ui.lastPos, which the next band is laid from). Reads are
// state/read-weather.mjs.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them.
// The band's x and the bank's x, y, dx and dy are doubles (one Float64Array): see DECISIONS.md. Everything else is whole.
import { MAP_CELLS } from '../data/expedition.mjs';
import { WD_N, WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY } from '../data/weather.mjs';

export function weather_new() {
  return {
    d: new Float64Array(WD_N),      // writer: weather_band_set, weather_band_move, weather_bank_set, weather_bank_move. The band's x, then the bank's x, y, dx, dy.
    band_on: 0,                     // writer: weather_band_set, weather_band_gone. 1 while the band is on the map.
    band_dir: 0,                    // writer: weather_band_set. 1 moving east, -1 moving west.
    band_t: 0,                      // writer: weather_band_set, weather_band_move. The band's own clock, in actions.
    bank_on: 0,                     // writer: weather_bank_set, weather_clear. 1 when this expedition has a bank.
    bank_at: 0,                     // writer: weather_bank_set. The action it starts at.
    marks: new Uint8Array(MAP_CELLS),   // writer: weather_mark, weather_marks_clear. 1 where a flash marked the cell for the turn.
    kept: new Int16Array(MAP_CELLS),    // writer: weather_keep, weather_marks_clear, weather_kept_put. The cells an earlier end of the day kept, in the order the turn visits them first (the reference's day.pend.storm).
    kept_n: 0,                      // writer: weather_keep, weather_marks_clear, weather_kept_put. How many of kept are in use.
    trip: 0,                        // writer: weather_trip_set, weather_clear. 1 once the band was over the Probe on an action.
    had: 0,                         // writer: weather_band_set, weather_clear. 1 when the expedition set out with a band.
    anchor: -1,                     // writer: weather_set_anchor. The cell the last expedition ended on, -1 before any.
  };
}

// A new expedition: no band, no bank, no trip flag. The anchor stays, and so do the marks: they wait for the world turn, which spends them (the reference keeps them in the day's pending list across expeditions).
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

// An expedition ends and the day goes on (the reference's endExpedition: day.pend.storm = the kept cells, then the expedition's own in rising cell order, each once): the marked cells not kept yet are added.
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

// A cell the save kept, in the save's order (a cell already kept is not put twice).
export function weather_kept_put(w, cell) {
  for (let i = 0; i < w.kept_n; i++) if (w.kept[i] === cell) return;
  w.kept[w.kept_n] = cell;
  w.kept_n += 1;
}

export function weather_trip_set(w) {
  w.trip = 1;
}

export function weather_set_anchor(w, cell) {
  w.anchor = cell;
}
