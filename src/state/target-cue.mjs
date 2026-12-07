// Which side of his place the way to the target leaves by, for the edge cue on foot (docs/map.md, the target's cue): a read-only query over
// state/map-way.mjs. It holds no field: the side is asked again at each draw, and it cannot move while he stays in the place, because the
// way is searched from the place he stands in.
import { DIR_COUNT } from '../data/walk.mjs';
import { map_way_next } from './map-way.mjs';
import { target_place } from './map-target.mjs';
import { realm_neighbour } from './realm.mjs';

export const CUE_NONE = -1;

// The side (DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT) he leaves his place by for the next place on the way to the target, or CUE_NONE
// where there is no target or no way to it is known.
export function target_cue_side(game) {
  const target = target_place(game);
  const next = target < 0 ? -1 : map_way_next(game, game.cell, target);
  for (let side = 0; next >= 0 && side < DIR_COUNT; side++) if (realm_neighbour(game.cell, side) === next) return side;
  return CUE_NONE;
}
