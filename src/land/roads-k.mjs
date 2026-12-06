// The constants of the realm's trail network (reference gen7/roads.mjs, pinned f901589): its tuning `P`, the kinds of a trail and of a
// destination as codes with one table of their words,
// and the fixed size of every list. A list that would pass its size is counted in `over` and reported, never grown.
// The words are written only by the baker and the checker; inside the maker a kind is a number.
import { DEST_WORDS, HEART_WORDS, ID_WORDS } from './features-k.mjs';

// The reference's `P`, name for name.
export const P = {
  HUBS: 3, // hubs a region
  HUB_GAP: 6, // cells (Chebyshev) between two hubs of a region, at least
  HUB_IN: 2, // a hub stands this many cells inside its region's border
  BASE: 10, // the cost of a step onto open meadow, low ground
  LAND: [0, 300, 4, 14, 0, 99], // by land kind: meadow, pond, rock, wood, water (a ford, below), cliff
  FORD: 24, // a step onto a ford
  BRIDGE: 12, // a step onto a bridge cell (cheaper than a ford, so the road takes a bridge it was offered)
  RAISED: 3, // a step on raised land
  RANGE_COST: 150, // + this on a step onto a range-belt cell away from a pass
  PASS_NEAR: 2, // cells (Chebyshev) round a pass where its range costs no more
  SLOPE_DIV: 6, // + |height difference| / 6 (height x 1000), at most SLOPE_MAX
  SLOPE_MAX: 8,
  WANDER: 6, // + 0 .. 6 from the whole-number noise, 4-cell lattice
  STAIR: 40, // a step up or down one of the region's stairs
  LOOPS: 75, // loop edges a realm, at most
  LOOP_REGION: 4, // loop edges whose middle lies in one region, at most
  LOOP_RATIO: 10, // a loop only where the tree's way round is this (in tenths) times the direct pair or more
  LOOP_GAP: 3, // cells between the middles of two loops, at least
  SHORE: 16, // + this on the three rings of land inside the coast
  SHORE_IN: 4, // a hub stands this many cells in from the realm's rim, at least
  WATERSIDE: 70, // + this on a cell beside deep water
  RUN_MAX: 12, // places of trail without a fork, at most
  SPUR: 4, // places a spur is long, at most
  DEST_REACH: 6, // a destination within this many places on its own level gets a branch to the trail
  BR_MAX_REALM: 10, // bridges a realm, at most
  BR_GAP: 8, // cells between two bridges, at least
  BR_SPAN: 2, // water cells a bridge crosses, at most
  BR_RATIO: 3, // a bridge only where the way round is this many times the bridge's own road
  REACH: 6, // places' walk from a destination, at most
  REACH_FILL: 7, // a hole is filled while a walkable place is farther than this
  DEST_GAP: 3, // cells (Chebyshev) between two destinations, at least
  TRAIL_RUN: 7, // places of trail with no destination within one place, at most
};

export const WATER = 4; // the land code of water
export const LAND_POND = 1;
export const LAND_WOOD = 3;
export const FAR = 0x3fffffff; // a distance never reached
export const BR_LIMIT = 60; // the way-round search of a bridge candidate: steps, at most
export const BR_NO_WAY = 9999; // the way round when there is none
export const RING_FAR = 999; // ring_dist of a cell with no trail on the grid
export const NET_ROUNDS = 40; // the network is made again at most this often when the edge probe closes a crossing
export const SPUR_PASSES = 6;
export const HOLE_ROUNDS = 400;
export const SPOT_ROUNDS = 800;
export const HASH_BRIDGE = 31;
export const HASH_HUB = 7;
export const HASH_HOLE = 19;
export const HASH_SPOT = 23;
export const SEED_NAME = 'road';

// A trail list's kind.
export const LK_TREE = 0;
export const LK_LOOP = 1;
export const LK_BRIDGE = 2;
export const LK_DEST = 3;
export const LK_SPUR = 4;
export const LK_START = 5; // the region's piece pass lays these (rewrite-land-region-1)
export const LK_WORDS = ['tree', 'loop', 'bridge', 'dest', 'spur', 'start'];

// A destination's kind: the features' seven first (features-k DK_*), then the kinds the trails add.
export const DK_FAR = 7;
export const DK_BRIDGE = 8;
export const DK_REACH = 9;
export const DK_SHORE = 10;
export const DK_BEND = 11;
export const DK_CLIFF = 12;
export const ROAD_DEST_WORDS = [...DEST_WORDS, 'far shore', 'bridge', 'reach', 'shore', 'stream bend', 'cliff foot'];

// The hearts the trails add after the features' four.
export const HEART_LANDMARK = 4;
export const HEART_OWN = 5;
export const ROAD_HEART_WORDS = [...HEART_WORDS, 'landmark ground (Reedpool)', "the land's own"];

// The feature a destination belongs to: a feature of the features' list (features-k FK_* with its number), or one of these without a
// number (the number is then 0 and not written).
export const FK_LAND = 10;
export const FK_MARSH = 11;
export const FK_SEA = 12;
export const FK_BRIDGE = 13; // 'bridge-' + the bridge's number
export const ROAD_ID_WORDS = [...ID_WORDS, 'land', 'marsh', 'sea', 'bridge'];

// The land's own spot a destination was put on (0 where it has none).
export const SP_NONE = 0;
export const SP_POND = 1;
export const SP_BEND = 2;
export const SP_CLIFF = 3;
export const SP_HOLLOW = 4;
export const SP_TREE = 5;
export const SP_OPEN = 6;
export const SP_COVE = 7;
export const SPOT_WORDS = [null, 'pond edge', 'stream bend', 'cliff foot', 'hollow', 'tree on a rise', 'open ground', 'cove shore'];

// Why no spur fits along a stretch.
export const WHY_WATER = 0;
export const WHY_NARROW = 1;
export const WHY_CLIFF = 2;
export const WHY_WORDS = ['water', 'narrow land', 'cliff'];

// The fixed sizes; each beside the largest count the 48 seeds reach (printed by tools/land/check-roads.mjs --all).
export const SIZE = {
  HUBS: 256, // 114 of the 48 seeds
  PAIRS: 512, // 241 (in one round of the network)
  LOOPS: 128, // 75 (P.LOOPS is 75)
  BRIDGES: 16, // 10 (P.BR_MAX_REALM is 10)
  BR_CANDS: 1024, // 352
  HUB_CANDS: 512, // 157 (a region's cells less the inner border)
  LISTS: 1024, // 417
  LIST_CELLS: 8192, // 3224 (the lists' cells, and the runs' cells too)
  DESTS: 1024, // 424 (the features' and what the trails add)
  FAR: 64, // 12 (a lake each)
  RUNS: 2048, // 549 (the runs of a pass, and the spurs' ends)
  STUCK: 64, // 1
  TREE_DEG: 16, // 5 (the largest number of tree edges at one hub)
  PATH: 256, // 85 (the longest stretch of trail between two spots)
  SHORE: 512, // 42 (the cells beside one lake)
};
