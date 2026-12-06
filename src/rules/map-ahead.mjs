// What the reach view's bottom line says of the cell the Probe faces (the reference's mapContext, the part the rewrite holds): whether
// the side toward it opens, and what lies in it. Reads the game and the world; writes only the status record it is handed.
// Not built, for want of the thing it names: stairs, scree and banks on the side, a landmark's name, what is left to take in the cell,
// the signs of a cell, and the words for a step off the land.
import { AHEAD_NONE, AHEAD_LAND, AHEAD_FOG, AHEAD_RANGE } from '../data/map.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { game_place } from '../state/game.mjs';
import { world_slot } from '../state/world.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { map_in_range } from './map.mjs';

// 1 when both places are held and the side between them does not open: the step is refused as a cliff (rules/map.mjs map_step).
function side_closed(game, world, to) {
  const here = world_slot(world, game.cell);
  const there = world_slot(world, to);
  if (here < 0 || there < 0) return 0;
  return edge_side_open(world.lv[here], world.lv[there], game.facing) === 0 ? 1 : 0;
}

// Sets out.ahead (an AHEAD_ code), out.ahead_land (the land of a shown cell), out.ahead_cliff (the side is closed) and out.walked (the
// place he stands in has been walked).
export function map_ahead_fill(out, game, world) {
  const to = realm_neighbour(world.realm, game.cell, game.facing);
  out.walked = game.slot >= 0 ? game_place(game, game.slot).walked : 0;
  out.ahead = AHEAD_NONE;
  out.ahead_land = 0;
  out.ahead_cliff = 0;
  if (to < 0) return;
  if (!map_in_range(game, to)) { out.ahead = AHEAD_RANGE; return; }
  out.ahead_cliff = side_closed(game, world, to);
  if (game.rev[to] === 0) { out.ahead = AHEAD_FOG; return; }
  out.ahead = AHEAD_LAND;
  out.ahead_land = world.realm.land[to];
}
