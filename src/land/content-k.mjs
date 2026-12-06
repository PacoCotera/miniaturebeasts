// The numbers of what a plan adds to a cell (reference gen7/places.mjs:306-374): the codes of its pieces, patches and prop kinds, and the
// sizes of its lists. The baker writes the words.
import { SPOT_MAX, SPOT_CELLS } from './plan-k.mjs';

// A prop of a wall or a landmark is a decor kind (decor-k.mjs: the rock shapes and the stump) except the Split Stone, a landmark prop that
// has no signed art (a named empty slot).
export const CK_SPLIT_STONE = -1;
export const CK_WORDS = ['split-stone'];

// The set pieces a plan adds.
export const PIECE_HEART_SLAB = 0;
export const PIECE_WORDS = ['heart-slab'];

// The ground patches under a heart: a bed on grass, the same on a raised top, the Split Stone's ground and its raised twin.
export const PATCH_BED = 0;
export const PATCH_BED_TOP = 1;
export const PATCH_SPLIT = 2;
export const PATCH_SPLIT_TOP = 3;
export const PATCH_WORDS = ['bed-ground', 'bed-ground-top', 'split-stone-ground', 'split-stone-ground-top'];

// The letters of a stamp's cells, as character codes: a wall prop R, the 2 x 1 heart slab S, a find's pod p, stone k, land's own m and
// chance
// stone c, the landmark L, a shelter tile h, a roof tile O, a bare tile x.
export const CH_WALL = 82;
export const CH_SLAB = 83;
export const CH_LANDMARK = 76;
export const CH_SHELTER = 104;
export const CH_ROOF = 79;
export const CH_BARE = 120;
export const CH_POD = 112;
export const CH_STONE = 107;
export const CH_LAND = 109;
export const CH_CHANCE = 99;

// The order a heart's finds are filled in, by their cell's letter: the heart's pod, then the other spots' pods and stones, then the land's
// kind, then the chance stones (a letter's place in this list; -1 for a letter that is no find).
export const SLOT_RANK = new Int8Array(128).fill(-1);
SLOT_RANK[CH_POD] = 0;
SLOT_RANK[CH_STONE] = 1;
SLOT_RANK[CH_LAND] = 2;
SLOT_RANK[CH_CHANCE] = 3;

// The patch's noise: a lattice of hashes this many tiles apart, the straight run a patch edge may keep, and the noise's amplitude.
export const PATCH_LATTICE = 3;
export const PATCH_RUN = 4;
export const PATCH_AMP = 3;

// The sizes of the lists of a content record (a plan has SPOT_MAX spots of SPOT_CELLS cells at most; a
// spot's cells are props, slots, pieces).
export const CONTENT_SPOTS = SPOT_MAX;
export const CONTENT_CELLS = SPOT_MAX * SPOT_CELLS;
export const PATCH_MAX = SPOT_MAX;   // the patches of a plan: one a spot at most
export const PATCH_TILES = 112;     // a patch lies in the footprint and two tiles round it: 11 x 9 = 99 tiles at most
export const CUT_CAP = 400;          // the tiles one pass of a patch's edge may cut
