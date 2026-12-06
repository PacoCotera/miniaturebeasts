// What the reach view's bottom line says of the cell the Probe faces (the reference's mapContext, the part the rewrite holds): the side
// toward it, what lies in it, the signs it and his own place carry, and the words for a step off the land. Reads the game and the world;
// writes only the status record it is handed.
// Not built, for want of the thing it names: stairs up and down (the realm holds each edge's kind but not the cells' levels), a dug bank
// (the dig is not in the game), "N to take" (the count reads a place's lifted tiles one place at a time), the signs the sweep leaves
// that the game does not keep (a slow beat, a charged stone, the deep "?"), a pin, the skull, a beacon and the burrow too narrow.
import {
  AHEAD_NONE, AHEAD_LAND, AHEAD_FOG, AHEAD_RANGE, AHEAD_SHORE, AHEAD_HIGH_CLIFFS, AHEAD_MORE_LAND,
  SIDE_OPEN, SIDE_CLIFF, SIDE_SCREE, SIDE_BANK, SIDE_CODE_MORE_LAND, SIDE_CODE_SCREE, SIDE_CODE_BANK, SIGN_POD, SIGN_TRACKS,
} from '../data/map.mjs';
import { LAND_CLIFF } from '../data/turn.mjs';
import { realm_neighbour, realm_on_coast } from '../state/realm.mjs';
import { game_place } from '../state/game.mjs';
import { world_slot } from '../state/world.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { known_pod, known_tracks_shown } from '../state/map-known.mjs';
import { map_in_range } from './map.mjs';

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

// The signs the cell carries, as SIGN_* bits: a pod he saw there and left, tracks the Probe read there (the map's own questions,
// state/map-known.mjs, so a word and a mark cannot disagree). A pod needs a place he has been in, as the reference's.
export function map_ahead_signs(game, cell) {
  const place = game_place(game, cell);
  let signs = 0;
  if (place.entered === 1) {
    for (let i = 0; i < place.pod.count; i++) if (known_pod(game, cell, i) === 1) signs |= SIGN_POD;
  }
  return known_tracks_shown(game, cell) === 1 ? signs | SIGN_TRACKS : signs;
}

// Sets out.ahead (an AHEAD_ code), out.ahead_land (the land of a shown cell), out.ahead_cliff (a SIDE_ code), out.walked (the place he
// stands in has been walked), out.ahead_cell (the cell he faces, or -1) and the signs of his own cell and the one he faces.
export function map_ahead_fill(out, game, world) {
  const to = realm_neighbour(world.realm, game.cell, game.facing);
  out.walked = game.slot >= 0 ? game_place(game, game.slot).walked : 0;
  out.here_signs = map_ahead_signs(game, game.cell);
  out.ahead = AHEAD_NONE;
  out.ahead_land = 0;
  out.ahead_cliff = SIDE_OPEN;
  out.ahead_cell = -1;
  out.ahead_signs = 0;
  if (to < 0) { off_land(out, game, world); return; }
  out.ahead_cell = to;
  const in_range = map_in_range(game, to);
  if (in_range === 1) out.ahead_cliff = side_kind(game, world, to);
  if (realm_on_coast(to) === 1) { out.ahead = AHEAD_SHORE; return; }   // the reference names the coast before the range's edge
  if (in_range === 0) { out.ahead = AHEAD_RANGE; return; }
  if (game.rev[to] === 0) { out.ahead = AHEAD_FOG; return; }
  out.ahead = AHEAD_LAND;
  out.ahead_land = world.realm.land[to];
  out.ahead_signs = map_ahead_signs(game, to);
}

// The words for the side that leads off the land: a region beyond it, the cliff the border is on his own cell, else the shore.
function off_land(out, game, world) {
  if (world.stones.sides[game.cell * 4 + game.facing] === SIDE_CODE_MORE_LAND) out.ahead = AHEAD_MORE_LAND;
  else out.ahead = world.realm.land[game.cell] === LAND_CLIFF ? AHEAD_HIGH_CLIFFS : AHEAD_SHORE;
}
