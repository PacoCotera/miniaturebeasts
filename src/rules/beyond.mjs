// The land beyond the Meadows, told on the start map (owner line 2026-12-31 09:20): once his first pod is home, each side of the map
// that has a baked land beyond it carries that land's name. The rules say which sides, and which places the chips keep clear of (the
// start places, the cursor, the flag, his own marks and the partner's ring); ui/beyond-marks.mjs stands them. Writes only the record.
import { first_walk } from './first-walk.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_BEYOND } from '../data/once.mjs';
import { PHASE_START, PHASE_PLACE, MAP_W, MAP_H } from '../data/expedition.mjs';
import { LAND_BAKED, SIGN_BOLT, SIGN_WARM } from '../data/map.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { realm_land_at, realm_land_kind, realm_first_cell, realm_neighbour, realm_cell_across } from '../state/realm.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { world_slot } from '../state/world.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { WAY_N, WAY_S, WAY_W, WAY_E } from '../data/walk.mjs';
import { ring_extra } from '../state/ring.mjs';
import { weather_band_bolt_column } from './weather.mjs';

// The realm cells of what a chip must not cover: the places a start can be chosen at, the cursor, the flag, his own marks, every sign the
// start map draws (the bolts and warm stones of the set-out, the storm band's bolt), and the square of the partner's ring round the cursor.
function clear_fill(out, game, realm, signs) {
  out.length = 0;
  for (let i = 0; i < realm.start_n; i++) out.push(realm.start_cell[i]);
  out.push(game.cursor);
  if (game.last_start >= 0) out.push(game.last_start);
  for (let i = 0; i < game.own_marks.count; i++) out.push(game.own_marks.cell[i]);
  for (let cell = 0; cell < signs.length; cell++) if ((signs[cell] & (SIGN_BOLT | SIGN_WARM)) !== 0) out.push(cell);
  const bolt = weather_band_bolt_column(game, realm.seed, realm_first_cell(realm, game.trip.atlas));   // a cell of the top row
  if (bolt >= 0) out.push(bolt);
  if (ring_extra(game) === 0) return;
  const range = TIER_RANGE[game.dock.tier] + 1;
  const col = game.cursor % MAP_W;
  const row = (game.cursor / MAP_W) | 0;
  for (let down = Math.max(0, row - range); down <= Math.min(MAP_H - 1, row + range); down++) {
    for (let across = Math.max(0, col - range); across <= Math.min(MAP_W - 1, col + range); across++) {
      out.push(down * MAP_W + across);
    }
  }
}

// Is the first pod home (the test the first walk ends by, rules/first-walk.mjs), or was it once: the words of the land beyond may be said.
function beyond_told(game) {
  return first_walk(game) === 0 || once_has(game.once, ONCE_BEYOND) === 1;
}

// How many places a cell is from the map's edge on `side` (N, S, W, E).
function edge_gap(cell, side) {
  const col = cell % MAP_W;
  const row = (cell / MAP_W) | 0;
  return [row, MAP_H - 1 - row, col, MAP_W - 1 - col][side];
}

// The kind of the baked land the cursor's place lies nearer to than his last flag does, the nearest of them, else 0 (the start map's foot
// says "toward the Cliffs"). A place no nearer to any edge with a baked land beyond it says nothing.
function toward_kind(game, realm, slot) {
  let kind = 0;
  let least = MAP_H;
  for (let side = 0; side < 4; side++) {
    const beside = realm_land_at(realm, slot, side);
    const gap = edge_gap(game.cursor, side);
    if (beside < LAND_BAKED || gap >= edge_gap(game.last_start, side) || gap >= least) continue;
    least = gap;
    kind = realm_land_kind(realm, beside - LAND_BAKED);
  }
  return kind;
}

// Fills status.start_beyond[side] for the four sides N, S, W, E with the LANDK_ kind of the baked land beyond that side, else 0,
// status.start_toward with the land the cursor's place brings him nearer (0 for none) and status.start_clear with the cells to keep clear.
// All 0 before the first pod is home and on every screen but the start map. `slot`: the land in play's place in the atlas (a land beside
// the Meadows has the Meadows beyond one side, which is no land to tell of: kind 0).
export function beyond_fill(status, game, realm, slot = LAND_MEADOWS) {
  const shown = game.phase === PHASE_START && beyond_told(game);
  for (let side = 0; side < 4; side++) {
    const beside = realm_land_at(realm, slot, side);
    status.start_beyond[side] = shown && beside >= LAND_BAKED ? realm_land_kind(realm, beside - LAND_BAKED) : 0;
  }
  status.start_toward = shown && game.last_start >= 0 ? toward_kind(game, realm, slot) : 0;
  if (shown) clear_fill(status.start_clear, game, realm, status.start_signs);
}

const SIDE_WAY = [WAY_N, WAY_S, WAY_W, WAY_E];

// The side of the map's edge the place he stands in opens across into a land in hand (the step a crossing takes: rules/expedition.mjs
// cross_verdict), the first of N, S, W, E, else -1.
function open_edge_side(game, world) {
  const here = world.lv[game.slot];
  for (let side = 0; side < 4; side++) {
    const there = realm_neighbour(game.cell, side) < 0 ? world.beside[side] : null;
    const slot = there === null ? -1 : world_slot(there, realm_cell_across(game.cell, side));
    if (slot >= 0 && edge_side_open(here, there.lv[slot], side) === 1) return side;
  }
  return -1;
}

// Fills status.far_kind (the LANDK_ kind of the land across, -1 for none) and status.far_way (the side, a WAY_ code) for the place he
// stands in: a border place whose side opens into a land beyond. -1 before the first pod is home and anywhere but in a place.
export function beyond_far_fill(status, game, world) {
  const side = game.phase === PHASE_PLACE && beyond_told(game) ? open_edge_side(game, world) : -1;
  status.far_kind = side < 0 ? -1 : realm_land_kind(world.realm, world.beside[side].slot);
  status.far_way = side < 0 ? WAY_N : SIDE_WAY[side];
}
