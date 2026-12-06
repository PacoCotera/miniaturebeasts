// The numbers a cell's hold reads (reference gen7/hold.mjs:23-33 and the hashes' tags): the finds' mix, the strike marks' odds, the tag
// words of the hold's hash, and the sizes of the lists. The kinds of a find are
// codes of this file; their words (FIND_WORDS) are written only by the baker.
import { CW, CH } from './levels-k.mjs';
import { TV_WATER, TV_MUD, TV_DEEP, TV_THICKET, TV_SCRUB, TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_FORD,
  TV_BRIDGE, TV_CLIFF, TV_COUNT } from './terrain-k.mjs';

export const FIND_FRUIT = 0;
export const FIND_DEW = 1;
export const FIND_STONE = 2;
export const FIND_POD = 3;
export const FIND_MATERIAL = 4;
export const FIND_KINDS = 5;
export const FIND_WORDS = ['fruit', 'dew', 'stone', 'pod', 'material'];   // the pools' order is the reference's: the draw walks them in it

export const SIGN_MOSS = 0;
export const SIGN_REEDLINE = 1;
export const SIGN_TRACKS = 2;
export const SIGN_WORDS = ['moss-hollow', 'reedline', 'tracks'];

export const TRACE_OUTPOST = 0;
export const TRACE_BEACON = 1;
export const TRACE_WORDS = ['outpost', 'beacon'];

// The tiles of a cell's own: 1 .. CW by 1 .. CH inside the area of CW + 2 by CH + 2 tiles.
export const CELL_TILES = CW * CH;

// Lists' sizes, with the most the reference can make: a cell holds at
// most 2 herd pods, 3 moss finds, a pearl, 9 of the count and 2 forced.
export const FIND_CAP = 24;
export const SPAWN_CAP = 8;
export const SIGN_CAP = 6;
export const SIGN_FIND_CAP = 3;
export const PATH_CAP = 700;     // the points of the two tracks' paths: half of a route's cells (at most CELL_TILES) and its last, each
export const REED_CAP = 64;
export const PROP_CAP = 1024;    // the props a window holds of one family, and in all
export const POOL_CAP = 1024;    // a pool: a tile or a prop's tile each at most, and the bushes' and trees' fruit
export const WADE_CAP = 64;
export const SCREE_CAP = 4;
export const STRIKE_CAP = 2;
export const TRACE_CAP = 2;
export const HERD_CAP = 4;
export const START_CAP = 200;    // the starts of a seed: 25 regions of 8 spawn cells at most

// How the tiles are told apart: a bit mask over the terrain codes (all under 32).
function mask_of(list) {
  const m = new Uint8Array(TV_COUNT);
  for (const t of list) m[t] = 1;
  return m;
}
export const WALK_TERRAIN = mask_of([TV_SAND, TV_PATH, TV_GRASS, TV_LITTER, TV_DRY, TV_TURF, TV_SCREE, TV_SCRUB, TV_FORD, TV_BRIDGE]);
export const WET_TERRAIN = mask_of([TV_WATER, TV_MUD, TV_DEEP]);
export const SOLID_TERRAIN = mask_of([TV_THICKET, TV_SCRUB]);
export const WATER_TERRAIN = mask_of([TV_WATER]);
export const BARE_TERRAIN = mask_of([TV_SAND, TV_SCREE, TV_LITTER, TV_PATH, TV_CLIFF]);

// The mix of the finds (reference hold.mjs:25-29): a kind's weight is its share, times its trim, times how much of the supply it has.
export const FIND_MEAN = 5.5;
export const FIND_OFFSET = -1.1;
export const FIND_MIN = 2;
export const FIND_MAX = 9;
export const FIND_PER_TILES = 8;
export const FIND_ROOM_TILES = 120;
export const KIND_SHARE = Float64Array.of(0.9, 1.1, 1.1, 1.35, 0.35);   // by kind code: fruit, dew, stone, pod, material
export const SPRING_CUPS = 0.7;
export const MIX_FIX = Float64Array.of(0.84, 1.18, 1.04, 1.14, 1.15);
export const SUPPLY_FULL = Float64Array.of(2.7, 1.5, 4.5, 4.5, 2);
export const PLAN_CAP = 16;
export const FIND_GUARD = 40;

// The strike marks: marks a land cell on average, by biome code (mixed, woods, fells, marsh, downs, thickets, tallwood, tarns, meres),
// the share of marks on sand with storm glass, the age a new land's mark
// starts at, and the bare tiles at which a cell's count stops growing.
export const STRIKE_PER_CELL = 0.28;
export const STRIKE_BIOME = Float64Array.of(1, 0.45, 1.8, 0.6, 1.1, 0.7, 0.35, 1.8, 0.7);
export const STRIKE_GLASS_PCT = 12;
export const STRIKE_START_AGE = 3;
export const STRIKE_BARE_PER = 40;
export const STRIKE_APART = 4;
export const HOST_OWN_BARE = 40;
export const MID_REACH = 6;
export const MID_X = 12.5;
export const MID_Y = 14.5;

// The soft ground: a wade crossing is at most this many tiles of water; a scree crossing runs at most SCREE_RUN tiles inwards.
export const MUD_MAX = 30;
export const SCREE_RUN = 5;

// The hash's tag words, and the numbers a tag is made of (the reference builds them as 'herd' + i, 'f' + guard, 'start-' + kind).
export const HERD_TAGS = ['herd0', 'herd1'];
export const GUARD_TAGS = Array.from({ length: FIND_GUARD }, (_, i) => 'f' + i);
export const START_TAGS = ['start-stone', 'start-pod'];
