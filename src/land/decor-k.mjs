// The decor's tables (the reference's gen7/decor.mjs head): terrain values, the families, the hash by position and its share, the tags,
// the coarse cell.
// A prop's and a decal's kind is a code; its word is in one table (R.words, made by decor_rules in decor-rules.mjs) and is written only
// by the baker.
// Every table here is a constant of the reference. The hash is whole numbers; U is the hash over 2^32, a division to a double:
// kept as the reference has it.
import { hash_mix, hash_pos, hash_share } from '../data/hash-pos.mjs';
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

// The landmarks' codes come after every word of the pin's rules (156): a word's code is a salt of the hash and a place in the tables, so
// the pin's own words keep theirs. decor_rules checks them.
export const K_STONE = 156;     // the Watch Stone's picture (the Hills)
export const K_ROOT = 157;      // the Great Root's picture (the Tallwood)
// The landmarks the pin does not have (docs/land-maker-port.md): a drawn landmark of a biome, one a land (an atlas slot of that biome).
// word: its sprite's kind; biome: the rules' word; pic: [width, height, foot x, foot y] of its picture in pixels (the tile set's sprite,
// foot = bottom row); foot: the tiles it stands on, from its own tile (dx, dy pairs: the tile set's footprint of the sprite); clear: the
// box of ground a site needs, tiles round the site; keep: the box where the pin's props may not be (none but trees, and those are taken
// away when `clears` says so); above, below, side: the tiles kept from the top, the bottom and the sides of its place, so the whole
// picture lies in one place (the stone's height, 4, from every edge; the root, 9.2 tiles tall and 8 wide: 10 above its foot, 6 to the
// sides). The Great Root is two pictures hung from one foot (the trunk is the prop, `pic`; the crown a canopy sprite of the tile set,
// 384 x 355, foot 178, 442): its box is the whole 384 x 443 picture and the crowns of the trees that would be drawn over it (a tree's
// crown reaches 67 px to each side and 131 px above its foot);
// knoll: the site stands on raised ground (a knoll's top); deep: tiles of the wood's own ground it needs all round.
export const LMK = [
  {
    kind: K_STONE, word: 'standing-stone-tall', biome: 'downs', pic: [80, 143, 64, 142], foot: [-1, 0, 0, 0], knoll: true, deep: 0,
    clears: false, above: 4, below: 4, side: 4, clear: { left: 3, right: 3, up: 4, down: 2 }, keep: { left: 3, right: 3, up: 3, down: 2 },
  },
  {
    kind: K_ROOT, word: 'great-root', biome: 'tallwood', pic: [384, 226, 178, 225],
    foot: [-1, 0, 0, 0, 1, 0, -2, -1, -1, -1, 0, -1, 1, -1, 2, -1], clears: true, knoll: false, deep: 8, above: 10, below: 4, side: 6,
    clear: { left: 3, right: 3, up: 2, down: 1 }, keep: { left: 5, right: 5, up: 9, down: 2 },
  },
];
// Tiles a site keeps from its slot's border: more than the widest keep-off box, so no box crosses into a neighbour land.
export const LMK_MARGIN = 8;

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
  PAD: 980, PEB: 990, MEM: 1000, SHRUB: 1010, REEDB: 1020, FLECK: 1030, OVERLAP: 1040, ROCK: 1050, SC: 1060, GROUND: 1100, LMK: 1200 };

export const CS = 16;              // the coarse cells of the seed index, in tiles
export const REGROW_SPARSE = 0.2;  // the share of the trees a ring took that grows again where trees are sparse
export const REGROW_DENSE = 5;     // trees a 100 tiles in the table from which a ring-cut cluster is grown again
// tiles beyond its reach a tree or bush may stand when a ring kept clear by a place took its place in the cluster
export const DISP = 7;

export const mix = hash_mix;
export const H = hash_pos;
export const U = hash_share;

// Is the tile inside the world's map?
export function in_map(L, x, y) {
  return x >= 0 && y >= 0 && x < L.w && y < L.h;
}

// The open low ground a prop may stand on (the biome grounds are patches of it).
export function is_open(t) {
  return t === TERR.GRASS || t === TERR.DRY || t === TERR.TURF;
}
