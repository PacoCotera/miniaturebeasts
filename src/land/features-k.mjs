// The constants of the realm's cuts and features (reference gen7/features.mjs, pinned f901589): its tuning, its kinds as codes
// with one table of their words,
// and the fixed size of every list. A list that would pass its size is counted in `over` and reported, never grown.
// The words are written only by the baker and the checker; inside the maker a kind is a number.

// The reference's `P`, name for name.
export const P = {
  STREAM_ACC: 20,
  STREAM_MIN: 4,
  RAV_MAX: 6,
  RAV_K: 40,
  RANGE_LIFT: 100,
  RANGE_MIN: 12,
  PASS_LIFT: 100,
  PASS_VALLEY: 4,
  PASS_MAX: 4,
  PASS_GAP: 8,
  DETOUR_MIN: 30,
  ESC_MIN: 4,
  LAKE_MIN: 5,
  DEST_GAP: 3,
  SPRING_MIN: 8,
  SPRING_NEAR: 2,
  SPRING_RUN: 8,
};

export const WATER = 4; // the land code of water (world.mjs L.WATER)
export const WALK_FAR = 9999; // a walk that never arrives
export const NO_FLOW = -1e9; // the height read off the realm's edge by a crest test
export const FLOW_PATH_MAX = 4000;
export const DIVIDE_STEPS = 20;
export const SPRING_ROUNDS = 8;
export const SOURCE_ROUNDS = 8;

// A water body's kind (the reference's 'river', 'lake', 'pond'); a feature's kind carries these three first.
export const KIND_RIVER = 0;
export const KIND_LAKE = 1;
export const KIND_POND = 2;
export const FK_STREAM = 3;
export const FK_FALLS = 4;
export const FK_RAVINE = 5;
export const FK_GAP = 6;
export const FK_RANGE = 7;
export const FK_PASS = 8;
export const FK_ESC = 9;
// The kind words in code order; the ids of a feature are `ID_WORDS[kind] + '-' + n`.
export const KIND_WORDS = ['river', 'lake', 'pond', 'stream', 'falls', 'ravine', 'through-ravine', 'range', 'pass', 'escarpment'];
export const ID_WORDS = ['river', 'lake', 'pond', 'stream', 'falls', 'ravine', 'gap', 'range', 'pass', 'escarpment'];

// Where a stream ends: the three body kinds follow MOUTH_END and MOUTH_COAST, so a body's kind + MOUTH_BODY is its mouth code.
export const MOUTH_END = 0;
export const MOUTH_COAST = 1;
export const MOUTH_BODY = 2;
export const MOUTH_WATER = 5;
export const MOUTH_STREAM = 6;
export const MOUTH_WORDS = ['end', 'coast', 'river', 'lake', 'pond', 'water', 'stream'];

// What a stream does where it leaves raised land (0 when it never does).
export const DROP_NONE = 0;
export const DROP_RAVINE = 1;
export const DROP_FALLS = 2;
export const DROP_SPILL = 3;
export const DROP_WORDS = [null, 'ravine', 'falls', 'spill'];

// A cliff-line edge: the raised cell's east or west wall, the south face, the back rim.
export const EDGE_E = 0;
export const EDGE_W = 1;
export const EDGE_S = 2;
export const EDGE_N = 3;
export const EDGE_WORDS = ['E', 'W', 'S', 'N'];

// A destination's kind, in the reference's own order (its sorts use order.indexOf(kind)), and the heart it asks for.
export const DK_PASS = 0;
export const DK_RAVINE = 1;
export const DK_FALLS = 2;
export const DK_RAVINE_HEAD = 3;
export const DK_FORD = 4;
export const DK_SPRING = 5;
export const DK_STREAM_MOUTH = 6;
export const DEST_WORDS = ['pass', 'ravine', 'falls', 'ravine head', 'ford', 'spring', 'stream mouth'];
export const HEART_POST_YARD = 0;
export const HEART_OVERHANG = 1;
export const HEART_BED = 2;
export const HEART_HERD = 3;
export const HEART_WORDS = ['post yard', 'overhang', "sleepers' bed", 'herd ground'];

// The axis of a neck or a gap: along x or along y.
export const AXIS_X = 0;
export const AXIS_Y = 1;
export const AXIS_WORDS = ['x', 'y'];

// The fixed sizes; each beside the largest count the 48 seeds reach (printed by tools/land/check-features.mjs --all).
export const SIZE = {
  BODIES: 256, // 91 of the 48 seeds
  STREAMS: 256, // 82
  FALLS: 32, // 3
  RAVINES: 32, // 4
  RAVINE_CELLS: 192, // 8 (RAV_MAX cells a ravine)
  GAPS: 64, // 16 (the cut lists' cells are PASS_MAX a gap)
  NECKS: 2048, // 890
  RANGES: 64, // 18
  CREST: 1024, // 204
  PASS_CANDS: 128, // 30
  PASSES: 64, // 16
  PASS_RANGES: 128, // 16
  EDGES: 4096, // 2218 (the cliff-line edges; the escarpments' edge list may not be smaller)
  LOOPS: 256, // 95
  ESCARPMENTS: 128, // 65
  ESC_EDGES: 4096, // 985
  ESC_FACES: 1024, // 438 (and the longest foot of one escarpment)
  ESC_STAIRS: 512, // 126
  ESC_FALLS: 32, // 3
  STAIRS: 512, // 191
  EMERGE: 256, // 42
  DESTS: 512, // 189
  FEATURES: 1024, // 255
  FEATURE_CELLS: 8192, // 1878
};
