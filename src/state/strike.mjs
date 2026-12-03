// The strikes inside the one game record (state/game.mjs holds it as g.strike): the stray strike rolled one action ahead, the map's warned
// strike, the place's warned strike, whether a warned strike has landed on
// this pass of the storm, the action of the last hit and the hits of the expedition. What a place keeps (the
// stones struck on this expedition) is g.place[cell].piece.struck
// (state/pieces.mjs). The reads at the end of the file say where a waiting strike is aimed and where the pods that fell lie.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them. Everything is whole numbers.
import { HIT_NEVER, SCOPE_MAP, SCOPE_PLACE } from '../data/strike.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { MAT_COUNT } from '../data/hold.mjs';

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
    // The places' warned strikes, by realm cell (the reference's live.strike: it stays with the place until he is back and it lands).
    ps_on: new Uint8Array(MAP_CELLS),     // writer: strike_ps_set, strike_ps_clear. 1 while the place holds one.
    ps_x: new Uint8Array(MAP_CELLS),      // writer: strike_ps_set. The tile it is aimed at.
    ps_y: new Uint8Array(MAP_CELLS),
    ps_at: new Int32Array(MAP_CELLS),     // writer: strike_ps_set. The action it lands at.
    ps_peak: new Uint8Array(MAP_CELLS),   // writer: strike_ps_set. 1 when it was drawn at the peak of the storm.
    pass_warned: 0,         // writer: strike_pass_set. 1 once a warned strike has landed on this pass over him; a stray needs it.
    hit_at: HIT_NEVER,      // writer: strike_hit_set, strike_clear. The expedition action of the last hit.
    hits: 0,                // writer: strike_hit_set, strike_clear. The hits of this expedition.
    // The Probe gone dark (the reference's ex.dark and ex.darkRep) and the skulls. They live here, with the hits, because the
    // last plate lost is what makes both; the weather's marks are the storm's
    // and the map's masks are what he has seen, and neither is where the Probe broke.
    dark: 0,                // writer: strike_dark_set. 1 while the Probe is dark: it takes nothing, is struck by nothing and calls nothing.
    // writer: strike_cost_set, strike_clear. The pods that fell where it went dark (the break card's "lies where it broke").
    dark_pods: 0,        
    // writer: strike_cost_set, strike_clear. The supplies lost, by MAT_*: the break card's "Lost: ...".
    dark_mat: new Uint8Array(MAT_COUNT),
    // writer: strike_skull_set, strike_skull_clear. 1 on a cell whose place holds the pods that fell; the map draws it, and the
    // arrival there clears it.
    skull: new Uint8Array((MAP_CELLS + 7) >> 3),   // one bit a cell (a byte a cell would cost 323 bytes of RAM, a bit 41)
  };
}

// A new expedition: nothing waits, nothing has hit.
export function strike_clear(s) {
  strike_stray_clear(s);
  strike_ms_clear(s);
  for (let c = 0; c < MAP_CELLS; c++) strike_ps_clear(s, c);
  s.pass_warned = 0;
  s.hit_at = HIT_NEVER;
  s.hits = 0;
  s.dark = 0;
  s.dark_pods = 0;
  s.dark_mat.fill(0);
}

// The Probe goes dark (1) or is lit again by the cradle (0). What the break cost stays, as the reference's darkRep does: the
// pods stay fallen.
export function strike_dark_set(s, v) {
  s.dark = v;
}

// What going dark cost: the pods that fell and the three supplies lost (e, d, s).
export function strike_cost_set(s, pods, e, d, m) {
  s.dark_pods = pods;
  s.dark_mat[0] = e;
  s.dark_mat[1] = d;
  s.dark_mat[2] = m;
}

export function strike_skull_set(s, cell) {
  s.skull[cell >> 3] |= 1 << (cell & 7);
}

export function strike_skull_clear(s, cell) {
  s.skull[cell >> 3] &= ~(1 << (cell & 7));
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
  s.ps_on[cell] = 1;
  s.ps_x[cell] = x;
  s.ps_y[cell] = y;
  s.ps_at[cell] = at;
  s.ps_peak[cell] = peak;
}

export function strike_ps_clear(s, cell) {
  s.ps_on[cell] = 0;
  s.ps_x[cell] = 0;
  s.ps_y[cell] = 0;
  s.ps_at[cell] = 0;
  s.ps_peak[cell] = 0;
}

export function strike_pass_set(s, v) {
  s.pass_warned = v;
}

// A hit: the action it was, and one more on the expedition's count.
export function strike_hit_set(s, acts) {
  s.hit_at = acts;
  s.hits += 1;
}

// The tile of the place `cell` its own warned strike is aimed at: 1 with out.x and out.y filled, else 0.
export function strike_warned_tile(s, cell, out) {
  if (s.ps_on[cell] === 0) return 0;
  out.x = s.ps_x[cell];
  out.y = s.ps_y[cell];
  return 1;
}

// The tile of the place `cell` a stray strike aimed at his tile in it waits for: 1 with out.x and out.y filled, else 0.
export function strike_stray_tile(s, cell, out) {
  if (s.stray_on === 0 || s.stray_scope !== SCOPE_PLACE || s.stray_cell !== cell) return 0;
  out.x = s.stray_x;
  out.y = s.stray_y;
  return 1;
}

// The cell the map's warned strike waits for, -1 when there is none.
export function strike_ms_cell(strike) {
  return strike.ms_on === 0 ? -1 : strike.ms_cell;
}

// The cell a stray strike aimed at his cell on the map waits for, -1 for none (one aimed at his tile of a place is not the map's).
export function strike_stray_map_cell(strike) {
  return strike.stray_on === 0 || strike.stray_scope !== SCOPE_MAP ? -1 : strike.stray_cell;
}

// Does the cell hold a skull: the pods that fell lie in its place?
export function strike_skull_at(s, cell) {
  return (s.skull[cell >> 3] >> (cell & 7)) & 1;
}
