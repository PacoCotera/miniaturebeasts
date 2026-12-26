// The decor's tables (the reference's gen7/decor.mjs head): terrain values, the families, the hash by position and its share, the tags,
// the coarse cell.
// A prop's and a decal's kind is a code; its word is in one table (R.words, made by decor_rules in decor-rules.mjs) and is written only
// by the baker.
// Every table here is a constant of the reference. The hash is whole numbers; U is the hash over 2^32, a division to a double:
// kept as the reference has it.
export const TERR = { DEEP: 1, WATER: 2, SAND: 3, MUD: 4, PATH: 5, GRASS: 6, EARTH: 7, CLIFF: 8, THICKET: 9, SCRUB: 10, LITTER: 11,
    DRY: 12, TURF: 13, SCREE: 14, PATHTOP: 19, FORD: 20, BRIDGE: 21 };

// The families of a cluster, in the order they are made and read: a later one never stands on a tile an earlier one holds.
export const FAM_TREES = 0;
export const FAM_ROCKS = 1;
export const FAM_STUMPS = 2;
export const FAM_BUSHES = 3;
export const FAM_SWEEPS = 4;
export const FAM_N = 5;
// What a prop of a list is of: the five families, then the scrub shrubs, the biome grounds' rocks, the Hollow Tree.
export const FAM_SHRUBS = 5;
export const FAM_GROUND = 6;
export const FAM_LANDMARK = 7;
export const FAM_REEDS = 8;
export const FAM_WORDS = ['trees', 'rocks', 'stumps', 'bushes', 'sweeps', 'shrubs', 'ground', 'landmark', 'reeds'];

// The fixed kinds, by code; the codes after them are made by decor_rules (rock shapes, ground pieces, flecks, scatter, reeds).
export const K_TREE_BROAD = 0;
export const K_TREE_AUTUMN = 1;
export const K_BUSH_BIG = 2;
export const K_STUMP = 5;
export const K_HOLLOW = 6;
export const K_SWEEP = 7;       // four codes, tall-grass, -b, -m, -bm
export const K_SHRUB = 11;      // four codes, shrub-1 .. shrub-4
export const K_PEBBLE = 15;     // three codes, pebbles-a .. c
export const K_LILY = 18;       // lily-pad, then lily-pad-flower
export const K_FIXED = ['tree-broad', 'tree-autumn', 'bush-big', 'bush-round', 'bush-small', 'stump', 'tree-hollow', 'tall-grass',
    'tall-grass-b', 'tall-grass-m', 'tall-grass-bm',
  'shrub-1', 'shrub-2', 'shrub-3', 'shrub-4', 'pebbles-a', 'pebbles-b', 'pebbles-c', 'lily-pad', 'lily-pad-flower'];

// The meadow scatter's plants (map-rules meadow.scatter): a kind of the rule is one or more slots of the set, each drawn in three sizes.
export const SC_KINDS = ['flower-pink', 'flower-white', 'flower-yellow', 'flower-blue', 'tuft', 'clump', 'shrub', 'bush', 'fleck'];
export const SC_SLOTS = [['flowers-1'], ['flowers-2'], ['flowers-3'], ['flowers-blue-pair'], ['tufts-1', 'tufts-2', 'tufts-3'],
    ['clump-tall', 'clump-tall-s'], ['shrub-1', 'shrub-2', 'shrub-3', 'shrub-4'], ['bush-round'], []];
export const SC_TUFT = 4;
export const SC_FLECK = 8;
export const SC_STEPS = ['', '-young', '-grown'];   // mid, young, grown
export const STEP_MID = 0;
export const STEP_YOUNG = 1;
export const STEP_GROWN = 2;

export const TAG = { SEED: 100, POS: 200, JIT: 300, GROW: 400, SIZE: 500, KIND: 600, USE: 700, HOLLOW: 800, CLUMP: 900, FLOWER: 910,
    FLKIND: 920, FLOFF: 930, TUFT: 940, TUFTKIND: 950, NUDGE: 960, REED: 970,
  PAD: 980, PEB: 990, MEM: 1000, SHRUB: 1010, REEDB: 1020, FLECK: 1030, OVERLAP: 1040, ROCK: 1050, SC: 1060,
  HEATH: 1070, HEATH_KIND: 1071, HEATH_X: 1072, HEATH_Y: 1073, HEATH_DX: 1074, HEATH_DY: 1075, HEATH_DR: 1076, HEATH_EDGE: 1077,
  GROUND: 1100 };

// The port's own ground cover of the Hills (lands-open-two-6): heather in drifts on the open turf of a biome. The number is the share of the
// biome's open turf the drifts are tried for (they draw about 29 percent of it). A drift is 6 to 30 clumps of a lattice (10 px across, 6 down,
// odd rows 5 px over, 2 px of jitter: the art desk's signed spacing); a biome not named here has none.
export const HEATHER_COVER = { downs: 0.38 };
export const HEATHER_SIZE = [12, 9];   // each clump's picture, and the pixel of it that stands on the point it is drawn at
export const HEATHER_FOOT = [6, 8];
export const HEATHER_COL_PX = 10;
export const HEATHER_ROW_PX = 6;
export const HEATHER_DRIFT_MIN = 6;
export const HEATHER_DRIFT_MAX = 30;
export const HEATHER_WORDS = ['shrub-heather', 'shrub-heather-m', 'shrub-heather-b', 'shrub-heather-b-m', 'shrub-heather-c',
  'shrub-heather-c-m'];

export const CS = 16;              // the coarse cells of the seed index, in tiles
export const REGROW_SPARSE = 0.2;  // the share of the trees a ring took that grows again where trees are sparse
export const REGROW_DENSE = 5;     // trees a 100 tiles in the table from which a ring-cut cluster is grown again
// tiles beyond its reach a tree or bush may stand when a ring kept clear by a place took its place in the cluster
export const DISP = 7;

export function mix(h0) {
  let h = h0 ^ (h0 >>> 16);
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

// The hash of a seed, a tag and a position (and a salt): a whole number below 2^32.
export function H(seed, tag, x, y, z) {
  let h = Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(tag, 0x85ebca6b);
  h = mix(h ^ Math.imul(x | 0, 0xc2b2ae35));
  h = mix(h ^ Math.imul(y | 0, 0x27d4eb2f));
  return mix(h ^ Math.imul(z | 0, 0x165667b1));
}

// The share of that hash, in [0, 1): a division to a double.
export function U(seed, tag, x, y, z) {
  return H(seed, tag, x, y, z) / 4294967296;
}

// Is the tile inside the world's map?
export function in_map(L, x, y) {
  return x >= 0 && y >= 0 && x < L.w && y < L.h;
}

// The open low ground a prop may stand on (the biome grounds are patches of it).
export function is_open(t) {
  return t === TERR.GRASS || t === TERR.DRY || t === TERR.TURF;
}
