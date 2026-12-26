// What the reach view's bottom line says of the cell the Probe faces (the reference's mapContext, the part the rewrite holds): the side
// toward it, what lies in it, the signs it and his own place carry, and the words for a step off the land. Reads the game and the world;
// writes only the status record it is handed.
// Not built, for want of the thing it names: stairs up and down (the realm holds each edge's kind but not the cells' levels), a dug bank
// (the dig is not in the game), "N to take" (the count reads a place's lifted tiles one place at a time), the signs the sweep leaves
// that the game does not keep (the deep "?"), a pin, the skull, a beacon and the burrow too narrow.
import {
  AHEAD_NONE, AHEAD_LAND, AHEAD_FOG, AHEAD_RANGE, AHEAD_SHORE, AHEAD_HIGH_CLIFFS, AHEAD_MORE_LAND, AHEAD_FAR_LAND,
  SIDE_OPEN, SIDE_CLIFF, SIDE_SCREE, SIDE_BANK, LAND_NONE, SIDE_CODE_SCREE, SIDE_CODE_BANK, SIGN_NAMED,
} from '../data/map.mjs';
import { LAND_CLIFF } from '../data/turn.mjs';
import { realm_neighbour, realm_in_range, realm_land_kind } from '../state/realm.mjs';
import { game_place } from '../state/game.mjs';
import { world_slot, world_land_beside } from '../state/world.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { known_signs } from '../state/map-signs.mjs';

// The kind of the side he faces when the step across it is refused: the manifest's code says a scree or an earth bank, else it is a cliff.
// SIDE_OPEN where both places are held and the side opens, or either is not held.
function side_kind(game, world, to) {
  const here = world_slot(world, game.cell);
  const there = world_slot(world, to);
  if (here < 0 || there < 0 || edge_side_open(world.lv[here], world.lv[there], game.facing) === 1) return SIDE_OPEN;
  const code = world.stones.sides[game.cell * 4 + game.facing];
  if (code === SIDE_CODE_SCREE) return SIDE_SCREE;
  return code === SIDE_CODE_BANK ? SIDE_BANK : SIDE_CLIFF;
}

// Sets out.ahead (an AHEAD_ code), out.ahead_land (the land of a shown cell), out.ahead_cliff (a SIDE_ code), out.walked (the place he
// stands in has been walked), out.ahead_cell (the cell he faces, or -1) and the signs of his own cell and the one he faces, as the map's
// sign book gives them (state/map-signs.mjs), so a word and a mark cannot disagree.
export function map_ahead_fill(out, game, world) {
  const to = realm_neighbour(game.cell, game.facing);
  const book = known_signs(game);
  out.walked = game.slot >= 0 ? game_place(game, game.slot).walked : 0;
  out.here_signs = book[game.cell] & SIGN_NAMED;
  out.ahead = AHEAD_NONE;
  out.ahead_land = 0;
  out.ahead_cliff = SIDE_OPEN;
  out.ahead_cell = -1;
  out.ahead_signs = 0;
  if (to < 0) { off_land(out, game, world); return; }
  out.ahead_cell = to;
  const in_range = realm_in_range(game, to);
  if (in_range === 1) out.ahead_cliff = side_kind(game, world, to);
  if (in_range === 0) { out.ahead = AHEAD_RANGE; return; }
  if (game.rev[to] === 0) { out.ahead = AHEAD_FOG; return; }
  out.ahead = AHEAD_LAND;
  out.ahead_land = world.realm.land[to];
  out.ahead_signs = book[to] & SIGN_NAMED;
}

// The words for the side that leads off the land: a land beyond it (the realm's table, which every place has; the stones' table has a
// row only for a place that holds stones), the cliff the border is on his own cell, else the shore.
function off_land(out, game, world) {
  const far = world.beside[game.facing];
  if (far !== null) {   // the land is in hand: he can step there
    out.ahead = AHEAD_FAR_LAND;
    out.ahead_kind = realm_land_kind(world.realm, far.slot);
    return;
  }
  if (world_land_beside(world, game.facing) !== LAND_NONE) out.ahead = AHEAD_MORE_LAND;
  else out.ahead = world.realm.land[game.cell] === LAND_CLIFF ? AHEAD_HIGH_CLIFFS : AHEAD_SHORE;
}
