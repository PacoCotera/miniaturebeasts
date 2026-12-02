// The strikes inside the one game record (state/game.mjs holds it as g.strike): the stray strike rolled one action ahead, the map's warned
// strike, the place's warned strike, whether a warned strike has landed on
// this pass of the storm, the action of the last hit and the hits of the expedition, and the plate last lost. What a place keeps (the
// stones struck on this expedition) is g.place[cell].piece.struck
// (state/pieces.mjs). Reads are state/read-strike.mjs. Each field has one writer, named beside it. Everything is whole numbers.
import { HIT_NEVER, PLATE_NONE, SCOPE_MAP } from '../data/strike.mjs';

export function strike_new() {
  return {
    stray_on: 0,            // writer: strike_stray_set, strike_stray_clear. 1 while a stray strike waits to land.
    stray_at: 0,            // writer: strike_stray_set. The expedition action it lands at.
    stray_scope: SCOPE_MAP, // writer: strike_stray_set. SCOPE_MAP or SCOPE_PLACE: aimed at his cell or at his tile of the place.
    stray_cell: 0,          // writer: strike_stray_set. The realm cell he stood in.
    stray_x: 0,             // writer: strike_stray_set. His tile in the place (0 on the map).
    stray_y: 0,
    ms_on: 0,               // writer: strike_ms_set, strike_ms_clear. 1 while the map's warned strike waits.
    ms_cell: 0,             // writer: strike_ms_set. The cell it will land on.
    ms_at: 0,               // writer: strike_ms_set. The action it lands at.
    ps_on: 0,               // writer: strike_ps_set, strike_ps_clear. 1 while a place's warned strike waits.
    ps_cell: 0,             // writer: strike_ps_set. The realm cell of the place it is aimed in.
    ps_x: 0,                // writer: strike_ps_set. The tile it is aimed at.
    ps_y: 0,
    ps_at: 0,               // writer: strike_ps_set. The action it lands at.
    ps_peak: 0,             // writer: strike_ps_set. 1 when it was drawn at the peak of the storm.
    pass_warned: 0,         // writer: strike_pass_set. 1 once a warned strike has landed on this pass over him; a stray needs it.
    hit_at: HIT_NEVER,      // writer: strike_hit_set, strike_clear. The expedition action of the last hit.
    hits: 0,                // writer: strike_hit_set, strike_clear. The hits of this expedition.
    lost_i: PLATE_NONE,     // writer: strike_hit_set, strike_clear. The plate last lost (its place in the bar), -1 for none.
    lost_press: 0,          // writer: strike_hit_set. The press count when it was lost, for the top bar's blink.
  };
}

// A new expedition: nothing waits, nothing has hit.
export function strike_clear(s) {
  strike_stray_clear(s);
  strike_ms_clear(s);
  strike_ps_clear(s);
  s.pass_warned = 0;
  s.hit_at = HIT_NEVER;
  s.hits = 0;
  s.lost_i = PLATE_NONE;
  s.lost_press = 0;
}

export function strike_stray_set(s, at, scope, cell, x, y) {
  s.stray_on = 1;
  s.stray_at = at;
  s.stray_scope = scope;
  s.stray_cell = cell;
  s.stray_x = x;
  s.stray_y = y;
}

// A strike that no longer waits leaves its fields at their start values, so the record of the game says only what waits.
export function strike_stray_clear(s) {
  s.stray_on = 0;
  s.stray_at = 0;
  s.stray_scope = SCOPE_MAP;
  s.stray_cell = 0;
  s.stray_x = 0;
  s.stray_y = 0;
}

export function strike_ms_set(s, cell, at) {
  s.ms_on = 1;
  s.ms_cell = cell;
  s.ms_at = at;
}

export function strike_ms_clear(s) {
  s.ms_on = 0;
  s.ms_cell = 0;
  s.ms_at = 0;
}

export function strike_ps_set(s, cell, x, y, at, peak) {
  s.ps_on = 1;
  s.ps_cell = cell;
  s.ps_x = x;
  s.ps_y = y;
  s.ps_at = at;
  s.ps_peak = peak;
}

export function strike_ps_clear(s) {
  s.ps_on = 0;
  s.ps_cell = 0;
  s.ps_x = 0;
  s.ps_y = 0;
  s.ps_at = 0;
  s.ps_peak = 0;
}

export function strike_pass_set(s, v) {
  s.pass_warned = v;
}

// A hit: the action it was, one more on the expedition's count, the plate that went (its place in the bar) and the press it went at.
export function strike_hit_set(s, acts, plate, press) {
  s.hit_at = acts;
  s.hits += 1;
  s.lost_i = plate;
  s.lost_press = press;
}
