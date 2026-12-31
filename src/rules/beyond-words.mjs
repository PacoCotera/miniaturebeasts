// The land beyond, said in the foot (owner line 2026-12-31 09:20): once his first pod is home, the start map's foot says which land a place
// brings him toward, and a border place whose side opens into a land says which. Both name the land that really lies beside the land he is
// in (state/realm.mjs realm_land_at, as a step across the edge does), and the side that leads back says the Meadows. Reads the game and
// the land in play; writes only the record (status.start_toward, status.far_kind, status.far_way).
import { first_walk } from './first-walk.mjs';
import { PHASE_START, PHASE_PLACE, MAP_W, MAP_H, MAP_CELLS } from '../data/expedition.mjs';
import { LAND_BAKED } from '../data/map.mjs';
import { WAY_N, WAY_S, WAY_W, WAY_E } from '../data/walk.mjs';
import { realm_land_at, realm_land_kind, realm_neighbour, realm_cell_across, realm_start_index } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { edge_side_open } from '../state/edge.mjs';

const SIDE_WAY = [WAY_N, WAY_S, WAY_W, WAY_E];
const NONE = -1;

// How many places a cell is from the map's edge on `side` (N, S, W, E).
function edge_gap(cell, side) {
  const col = cell % MAP_W;
  const row = (cell / MAP_W) | 0;
  return [row, MAP_H - 1 - row, col, MAP_W - 1 - col][side];
}

// Is the cursor's place the one the map brackets nearest to the edge on `side` (the first of them by cell when two are as near)? Only the
// bracketed places, the starts the list offers, compete; a place the map shows with no bracket (lit by lightning) says nothing and takes
// the word from none of them.
function nearest_offered(game, realm, side) {
  const gap = edge_gap(game.cursor, side);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const there = edge_gap(cell, side);
    if (cell !== game.cursor && (there < gap || (there === gap && cell < game.cursor)) && realm_start_index(realm, cell) >= 0) return false;
  }
  return true;
}

// The LANDK_ kind of the baked land the cursor's place says "toward", else -1. A land beside the one he is in is said by one place only:
// the bracketed place the map offers nearest to that land's edge, and only if it lies nearer to that edge than his last flag does. A
// place says at most one land, the nearest of those it is the place for.
function toward_kind(game, world) {
  if (realm_start_index(world.realm, game.cursor) < 0) return NONE;
  let kind = NONE;
  let least = MAP_H;
  for (let side = 0; side < 4; side++) {
    const beside = realm_land_at(world.realm, world.slot, side);
    const gap = edge_gap(game.cursor, side);
    if (beside < LAND_BAKED || gap >= edge_gap(game.last_start, side) || gap >= least) continue;
    if (!nearest_offered(game, world.realm, side)) continue;
    least = gap;
    kind = realm_land_kind(world.realm, beside - LAND_BAKED);
  }
  return kind;
}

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

// Fills status.start_toward (the LANDK_ kind the start map's cursor place brings him nearer, -1 for none), status.far_kind (the LANDK_ kind
// of the land across the open side of the border place he stands in, -1 for none) and status.far_way (that side, a WAY_ code). All none
// before the first pod is home, and each on every screen but its own.
export function beyond_words_fill(status, game, world) {
  const told = first_walk(game) === 0;   // the first pod is home: the test the first walk ends by
  status.start_toward = told && game.phase === PHASE_START && game.last_start >= 0 ? toward_kind(game, world) : NONE;
  const side = told && game.phase === PHASE_PLACE ? open_edge_side(game, world) : -1;
  status.far_kind = side < 0 ? NONE : realm_land_kind(world.realm, world.beside[side].slot);
  status.far_way = side < 0 ? WAY_N : SIDE_WAY[side];
}
