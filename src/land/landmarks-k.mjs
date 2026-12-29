// The landmarks' numbers and names (reference gen7/landmarks.mjs:13-25, 27 and gen7/landmark-names.mjs). Four kinds, as codes; the words of
// a kind and of its names are written only by the baker.
// Spacing: no two landmarks within two cells of each other (Chebyshev distance 3 or more), and none of one kind within five places (6
// or more). Across a region's edge the same holds because a landmark stands LM_KIND_EDGE or more cells in from its region's edge (3 + 3
// + 1 = 7 apart at least).
import { MW, MH } from './realm-k.mjs';

export const LM_HOLLOW = 0;
export const LM_WINDSTEP = 1;
export const LM_SPLIT = 2;
export const LM_REEDPOOL = 3;
export const LM_KINDS = 4;          // the kinds the realm places by its lattice
export const LM_STONE = 4;          // the Watch Stone and the Great Root: drawn landmarks, one a land of their biome, whose site the decor
export const LM_ROOT = 5;           // makes (decor-landmark.mjs); the hold gives them their record and name, the realm does not place them
export const LM_WORDS = ['hollow-tree', 'windstep', 'split-stone', 'reedpool', 'watch-stone', 'great-root'];

export const LM_SPACING = 3;       // Chebyshev distance between two landmarks of different kinds, at least
export const LM_KIND_SPACING = 6;  // between two of one kind: more than the widest reach (5 places each way)
export const LM_KIND_EDGE = 3;     // cells in from the region's edge a landmark (not the Hollow Tree) stands
export const LM_SHARE = 1 / 40;    // the target share of land cells a region's own kind takes: a double, as the reference has it (the whole
                                   // division can round the other way)

export const LM_PLACED_CAP = 48;   // the landmarks of a region and the Hollow Trees of its eight neighbours that stand beside them
export const LM_SLOT_CAP = 32;     // the landmarks a region keeps (a kind holds at most MW * MH * LM_SHARE = 8 of its own)

// The kinds a region may call its own, in the order the lattice turns through them.
export const LM_SIGNATURE = Int8Array.of(LM_SPLIT, LM_WINDSTEP, LM_REEDPOOL);

export const LM_CELLS = MW * MH;

// editorial's lists of names, a kind each (the reference's landmark-names.mjs), with the one that promises a find ("Fruitfall") left out as
// the reference leaves it out: a name is its index in its kind's list below.
export const LM_NAME_WORDS = [
  ['Hollow Tree', 'Great Hollow', 'Hollow Bole', 'Root Clearing', 'Ring Grove', 'Deep Grove', 'Wide Roots', 'Moss Bole', 'Still Grove',
    'Leaning Hollow', 'Tall Hollow'],
  ['Windstep', 'Lone Tree Step', 'High Shelf', 'Grass Stair', 'Long Step', 'Thistle Shelf', 'Wind Shelf', 'Tree on the Ledge', 'Broad Step',
    'Top Meadow', 'Bright Shelf', 'Ridge Step'],
  ['Split Stone', 'Split Rock', 'Cracked Stone', 'Two Halves', 'Struck Rock', 'Seam Rock', 'Forked Stone', 'Stone at the Crossing',
    'Cleft Stone', 'Sand Stone', 'Broken Rock', 'Halved Stone'],
  ['Reedpool', 'Reed Bank', 'Still Pool', 'Island Pond', 'Stone Pool', 'Reed Shore', 'Clear Pond', 'Round Pool', 'Sandy Shore', 'Rush Pond',
    'Quiet Water', 'Islet Pool'],
  ['Watch Stone'],   // editor: every one carries this name
  ['Great Root'],
];

export const LM_NAME_MAX = 12;
