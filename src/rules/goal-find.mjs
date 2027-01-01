// The first rung of the goal ladder when no Loika is met ("Find a Loika · feed her"). In a place of another land than the Meadows whose
// ground no Loika lives on (meadow and pond edge are hers: land/life-k.mjs LIFE_LOIKA_LANDS) that line is not true of the place: it
// says a creature, and names the nearest named one of the place when there is one.
import { LAND_MEADOWS } from '../data/hold.mjs';
import { LIFE_LOIKA_LANDS } from '../land/life-k.mjs';
import { night_is_named } from '../state/night.mjs';
import { follow_nearest } from './follow.mjs';

function named_is(game, pl, i) {
  return night_is_named(game.night, pl.cr_id[i]);
}

// Sets out.goal_any (1: the line is for any creature, not a Loika) and, then, out.goal_id: the named one's id, else -1.
export function goal_find_fill(out, game) {
  const world = game.world;
  const other = world !== null && world.slot !== LAND_MEADOWS && game.cell >= 0;
  out.goal_any = other && ((LIFE_LOIKA_LANDS >> world.realm.land[game.cell]) & 1) === 0 ? 1 : 0;
  if (out.goal_any === 1) out.goal_id = follow_nearest(game, named_is);
}
