// The weather inside the one game record (state/game.mjs holds it as g.weather): the storm band, the fog bank, the cells the flashes marked
// for the turn, the trip's flag, whether the expedition had a storm, and the cell the last expedition ended on (the reference's
// S.ui.lastPos, which the next band is laid from). The reads at the end of the file (the reference's stormCovers, stormLull, stormRain,
// stormPeak, stormLevel, fogActive, inFog, fogNear) write nothing. A note names the setter rules call; the file's own copy, clear and load
// functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. The band's x and the bank's x, y, dx and
// dy are doubles (one Float64Array): see DECISIONS. Everything else is whole.
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { realm_cell_by } from './realm.mjs';
import {
  WD_N, WD_BAND_X, WD_BANK_X, WD_BANK_Y, WD_BANK_DX, WD_BANK_DY,
  BAND_W, BAND_SPEED, BAND_CRAWL, BAND_BEAT, RAIN_OFF, PEAK_OFF, LULL_CLOCK, LULL_FROM, LEVEL_NEAR, LEVEL_PEAK, LEVEL_RAIN, LEVEL_COVERED,
  BANK_RADIUS, BANK_NEAR, BANK_EDGE, BANK_X_MAX, BANK_Y_MAX, TRAIL_THIS, TRAIL_KEPT,
} from '../data/weather.mjs';

export function weather_new() {
  return {
    // writer: weather_band_set, weather_band_move, weather_bank_set, weather_bank_move. The band's x, then the bank's x, y, dx, dy.
    values: new Float64Array(WD_N),
    band_on: 0,                     // writer: weather_band_set, weather_band_gone. 1 while the band is on the map.
    band_dir: 0,                    // writer: weather_band_set. 1 moving east, -1 moving west.
    band_t: 0,                      // writer: weather_band_set, weather_band_move. The band's own clock, in light.
    // writer: weather_band_move, weather_band_gone, weather_clear. 1 when the action just taken was a beat of the band's clock. Not saved:
    // it is read within the action that set it.
    beat: 0,
    // writer: weather_pt_told, weather_clear. What the partner's weather line said last on this walk (data/partner.mjs PW_*): the same line
    // is never said twice in a row. Not saved.
    pt_told: 0,
    bank_on: 0,                     // writer: weather_bank_set, weather_clear. 1 when this expedition has a bank.
    bank_at: 0,                     // writer: weather_bank_set. The action it starts at.
    marks: new Uint8Array(MAP_CELLS),   // writer: weather_mark, weather_marks_clear. 1 where a flash marked the cell for the turn.
    // writer: weather_keep, weather_marks_clear, restore-weather. The cells an earlier end of the day kept, in the order the turn
    // visits them first (the reference's day.pend.storm).
    kept: new Int16Array(MAP_CELLS),
    kept_n: 0,                      // writer: weather_keep, weather_marks_clear, restore-weather. How many of kept are in use.
    // writer: weather_trail_add, weather_clear, weather_keep, weather_trail_spent, restore-weather. The cells he has walked on the map:
    // TRAIL_THIS for this expedition's (the reference's ex.trail), TRAIL_KEPT for those an earlier end of the day kept (day.pend.trail).
    trail: new Uint8Array(MAP_CELLS),
    trip: 0,                        // writer: weather_trip_set, weather_clear. 1 once the band was over the Probe on an action.
    had: 0,                         // writer: weather_band_set, weather_clear. 1 when the expedition set out with a band.
    anchor: -1,                     // writer: weather_set_anchor. The cell the last expedition ended on, -1 before any.
    // writer: weather_last_storm_set, restore-weather. Where the last turn said the storm was (the reference's S.lastStorm): the place
    // kind (data/turn.mjs TURN_PLACE_*) plus one, 0 when it said none.
    last_storm: 0,
  };
}

// A new expedition: no band, no bank, no trip flag. The anchor stays, and so do the marks: they wait for the world turn, which spends them
// (the reference keeps them in the day's pending list across expeditions).
export function weather_clear(weather) {
  weather.values.fill(0);
  weather.band_on = 0;
  weather.band_dir = 0;
  weather.band_t = 0;
  weather.beat = 0;
  weather.pt_told = 0;
  weather.bank_on = 0;
  weather.bank_at = 0;
  weather.trip = 0;
  weather.had = 0;
  for (let cell = 0; cell < MAP_CELLS; cell++) weather.trail[cell] &= TRAIL_KEPT;   // the new expedition's trail starts empty
}

// The band is laid: west edge x, going `dir`, its clock at `turn`. The expedition had a storm.
export function weather_band_set(weather, x, dir, turn) {
  weather.values[WD_BAND_X] = x;
  weather.band_on = 1;
  weather.band_dir = dir;
  weather.band_t = turn;
  weather.had = 1;
}

// One action of the band: the west edge moves by `step` (already signed) and the clock goes up by the light the action spent. The action is
// a beat when the clock passed a multiple of BAND_BEAT.
export function weather_band_move(weather, step, light) {
  weather.values[WD_BAND_X] += step;
  weather.beat = Math.floor((weather.band_t + light) / BAND_BEAT) > Math.floor(weather.band_t / BAND_BEAT) ? 1 : 0;
  weather.band_t += light;
}

export function weather_band_gone(weather) {
  weather.band_on = 0;
  weather.beat = 0;
}

// A bank stands: `bank` is { x, y, dx, dy, at }, its centre, its drift and the act it came at.
export function weather_bank_set(weather, bank) {
  weather.values[WD_BANK_X] = bank.x;
  weather.values[WD_BANK_Y] = bank.y;
  weather.values[WD_BANK_DX] = bank.dx;
  weather.values[WD_BANK_DY] = bank.dy;
  weather.bank_on = 1;
  weather.bank_at = bank.at;
}

// The bank drifts: its centre to (x, y), already kept inside the map.
export function weather_bank_move(weather, x, y) {
  weather.values[WD_BANK_X] = x;
  weather.values[WD_BANK_Y] = y;
}

export function weather_mark(weather, cell) {
  weather.marks[cell] = 1;
}

export function weather_marks_clear(weather) {
  weather.marks.fill(0);
  weather.kept_n = 0;
}

// An expedition ends and the day goes on (the reference's endExpedition: day.pend.storm = the kept cells, then the expedition's own in
// rising cell order, each once): the marked cells not kept yet are added, and the expedition's trail joins the day's (turnPending).
export function weather_keep(weather) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if ((weather.trail[cell] & TRAIL_THIS) !== 0) weather.trail[cell] |= TRAIL_KEPT;
    if (weather.marks[cell] === 0) continue;
    let at = 0;
    while (at < weather.kept_n && weather.kept[at] !== cell) at++;
    if (at === weather.kept_n) {
      weather.kept[at] = cell;
      weather.kept_n += 1;
    }
  }
}

// He is on `cell` of the map (the reference's ex.trail.push).
export function weather_trail_add(weather, cell) {
  weather.trail[cell] |= TRAIL_THIS;
}

// The turn has read the day's pending trail: the day's is empty, the expedition's own stays (the reference's `S.day = freshDay()` leaves
// ex.trail, which a night passed mid-expedition reads again at the next turn).
export function weather_trail_spent(weather) {
  for (let cell = 0; cell < MAP_CELLS; cell++) weather.trail[cell] &= TRAIL_THIS;
}

export function weather_trip_set(weather) {
  weather.trip = 1;
}

export function weather_set_anchor(weather, cell) {
  weather.anchor = cell;
}

// The turn said the storm was in the kind of place `place` (a TURN_PLACE_* code), or said none (-1).
export function weather_last_storm_set(weather, place) {
  weather.last_storm = place + 1;
}

// The band covers the column: its west edge is left of the column's east edge and its east edge right of the column's west edge.
export function weather_covers(weather, col) {
  return weather_band_covers(weather.band_on, weather.values[WD_BAND_X], col);
}

// The same test on the band as the map reads it (weather_band_read): one notion of a covered column for the rules and the picture.
export function weather_band_covers(on, x, col) {
  return on !== 0 && col + 1 > x && col < x + BAND_W;
}

// The band as the map reads it, in `out` ({ on, west, dir, heading }): is there one, its west edge in columns (the double the game keeps)
// and the way it moves. heading is 1: the band is the game's, and the map shows where it is going.
export function weather_band_read(weather, out) {
  out.on = weather.band_on;
  out.west = weather.values[WD_BAND_X];
  out.dir = weather.band_dir;
  out.heading = 1;
}

// The action just taken was a beat of the band's clock (once in BAND_BEAT light): the flash and the strikes' rolls are made on a beat only.
export function weather_beat(weather) {
  return weather.band_on !== 0 && weather.beat !== 0;
}

// Under the band it rains in spells: the last thirty of every hundred and twenty light of its clock are quiet.
export function weather_lull(weather) {
  return weather.band_on !== 0 && weather.band_t % LULL_CLOCK >= LULL_FROM;
}

// How far the column's centre is from the band's centre when its west edge is at x.
function off_at(x, col) {
  return Math.abs(col + 0.5 - (x + BAND_W / 2));
}

// How far the column's centre is from the band's centre (99 with no band).
export function weather_off(weather, col) {
  if (weather.band_on === 0) return 99;
  return off_at(weather.values[WD_BAND_X], col);
}

// The light until the band's core has passed the column (the reference's rainEndsIn, which counted actions): 0 when the core is not
// over it now, or does not leave within `within` light; else 1 to `within`. The band is stepped a light at a time: a crawl while it
// covers the column, else its speed.
export function weather_rain_ends_in(weather, col, within) {
  if (weather.band_on === 0 || off_at(weather.values[WD_BAND_X], col) >= RAIN_OFF) return 0;
  let x = weather.values[WD_BAND_X];
  for (let step = 1; step <= within; step++) {
    x += (weather_band_covers(1, x, col) ? BAND_CRAWL : BAND_SPEED) * weather.band_dir;
    if (off_at(x, col) >= RAIN_OFF) return step;
  }
  return 0;
}

// The light until the rain over the column turns, 1 to `within`, else 0: it rains now and stops or pauses (the core passes, or the lull
// begins), or it is dry now and begins (the band comes over, or the lull ends). The same steps and the same clock as the band's own
// (rules/weather.mjs weather_act, a light an action in a place), read ahead; nothing is written.
export function weather_rain_turns_in(weather, col, within) {
  if (weather.band_on === 0) return 0;
  const now = weather_rain(weather, col);
  let x = weather.values[WD_BAND_X];
  for (let step = 1; step <= within; step++) {
    x += (weather_band_covers(1, x, col) ? BAND_CRAWL : BAND_SPEED) * weather.band_dir;
    const rain = off_at(x, col) < RAIN_OFF && (weather.band_t + step) % LULL_CLOCK < LULL_FROM;
    if (rain !== now) return step;
  }
  return 0;
}

// The partner's weather line was said: `told` is PW_SETTLE or PW_BOUNCE.
export function weather_pt_told(weather, told) {
  weather.pt_told = told;
}

export function weather_rain(weather, col) {
  return weather_off(weather, col) < RAIN_OFF && !weather_lull(weather);
}

export function weather_peak(weather, col) {
  return weather_off(weather, col) < PEAK_OFF;
}

// The bolts on the bottom line at his column: 3 at the peak, 2 in rain, 1 under the band's edge, in a lull or while its leading edge is
// under four columns away, else 0.
export function weather_level(weather, col) {
  if (weather.band_on === 0) return 0;
  if (weather_rain(weather, col)) return weather_peak(weather, col) ? LEVEL_PEAK : LEVEL_RAIN;
  if (weather_covers(weather, col)) return LEVEL_COVERED;
  const x = weather.values[WD_BAND_X];
  const gap = weather.band_dir > 0 ? col - (x + BAND_W) : x - (col + 1);
  return gap < LEVEL_NEAR ? LEVEL_COVERED : 0;
}

// The bank's centre after one drift, kept inside the map; one that came in across the map's edge (rules/weather.mjs weather_cross) stands
// outside it and drifts in by its own drift, it never jumps to the edge.
export function weather_bank_drift(at, by, lo, hi) {
  if (at < lo || at > hi) return at + by;
  const next = at + by;
  return next < lo ? lo : next > hi ? hi : next;
}

// The bank has started: this expedition has one and its action is reached.
export function weather_bank_active(weather, acts) {
  return weather.bank_on !== 0 && acts >= weather.bank_at;
}

// The actions until the bank over the cell turns, 1 to `within`, else 0: it stands over the cell now and leaves, or it does not and comes
// (it starts at its action, or drifts over). The same drift once an action as rules/weather.mjs weather_act, read ahead; nothing is
// written.
export function weather_bank_turns_in(weather, acts, cell, within) {
  if (weather.bank_on === 0) return 0;
  const cx = (cell % MAP_W) + 0.5, cy = Math.floor(cell / MAP_W) + 0.5;
  const now = weather_in_bank(weather, acts, cell);
  let x = weather.values[WD_BANK_X], y = weather.values[WD_BANK_Y];
  for (let step = 1; step <= within; step++) {
    const active = acts + step >= weather.bank_at;
    if (active) {
      x = weather_bank_drift(x, weather.values[WD_BANK_DX], BANK_EDGE, BANK_X_MAX);
      y = weather_bank_drift(y, weather.values[WD_BANK_DY], BANK_EDGE, BANK_Y_MAX);
    }
    if ((active && Math.hypot(cx - x, cy - y) < BANK_RADIUS ? 1 : 0) !== now) return step;
  }
  return 0;
}

// The cell's centre is nearer the bank's centre than its radius.
export function weather_in_bank(weather, acts, cell) {
  if (!weather_bank_active(weather, acts)) return 0;
  const cx = cell % MAP_W;
  const cy = (cell / MAP_W) | 0;
  return Math.hypot(cx + 0.5 - weather.values[WD_BANK_X], cy + 0.5 - weather.values[WD_BANK_Y]) < BANK_RADIUS ? 1 : 0;
}

// Any cell of the 5 x 5 square round the cell is in the bank.
export function weather_bank_near(weather, acts, cell) {
  if (!weather_bank_active(weather, acts)) return 0;
  for (let dy = -BANK_NEAR; dy <= BANK_NEAR; dy++) {
    for (let dx = -BANK_NEAR; dx <= BANK_NEAR; dx++) {
      const near = realm_cell_by(cell, dx, dy);
      if (near >= 0 && weather_in_bank(weather, acts, near)) return 1;
    }
  }
  return 0;
}
