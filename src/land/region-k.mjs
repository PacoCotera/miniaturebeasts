// The region's constants and its record (gen7/region.mjs, pinned f901589). A region is 16 x 20 cells (MW x MH) at an atlas slot of the
// realm.
// Names are numbers inside: a fail is a code (FAIL_WORDS is the one table of their words, written only by the checker and the baker); a
// side is a code of edge.mjs; a border's kind is BK_*.
import { MW, MH, ATLAS } from './realm-k.mjs';
import { NC, SIDE_UP } from './edge.mjs';

export { NC };
export const NE = 2 * NC;
export const SPAWN_MAX = 8;
export const SPAWNS_WANT = 5;
export const DEPOTS_WANT = 6;
export const POOL_MAX = 16;
export const BORDER_LEN = 20;
export const STRANDED_MAX_PCT = 6;
export const WALK_MIN = 260;
export const PORT_TRIES = 12;
export const FORD_KEEP = 2;

export const FAIL_STEP = 0;
export const FAIL_RING = 1;
export const FAIL_SADDLE = 2;
export const FAIL_CORNER = 3;
export const FAIL_GATE = 4;
export const FAIL_SPAWNS = 5;
export const FAIL_COMP = 6;
export const FAIL_COMP_SHARE = 7;
export const FAIL_WALK = 8;
export const FAIL_SHARE = 9;
export const FAIL_RAMPS = 10;
export const FAIL_WAYS = 11;
export const FAIL_WORDS = ['step', 'ring', 'saddle', 'corner', 'gate', 'spawns', 'comp', 'compShare', 'walk', 'share', 'ramps', 'ways'];
// the fails the coast's rim regions do not draw again for (the reference's LAND_SHAPE)
export const LAND_SHAPE_MASK = (1 << FAIL_WALK) | (1 << FAIL_WAYS) | (1 << FAIL_COMP_SHARE) | (1 << FAIL_SHARE);

export const BK_MAPEND = 0;
export const BK_CLIFF = 1;
export const BK_OPEN = 2;
export const BK_WORDS = ['mapend', 'cliff', 'open'];

export const CROSS_EAST = 0;
export const CROSS_SOUTH = 1;

export { MW, MH, ATLAS, SIDE_UP };

// The realm index of a region cell c at slot (ax, ay).
export function region_wc(ax, ay, c) {
  return (ay * MH + ((c / MW) | 0)) * (ATLAS * MW) + ax * MW + (c % MW);
}

// A cell is inner when it is off the region's border cells (pieces that change land stay off them, so neighbours never see them).
export function cell_inner(c) {
  const x = c % MW;
  const y = (c / MW) | 0;
  return x >= 1 && y >= 1 && x < MW - 1 && y < MH - 1;
}
