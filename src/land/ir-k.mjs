// The numbers and the words of a cell's IR (reference gen7/place.mjs decorIR, irOf, cellIR; gen7/sea.mjs seaIR). The IR's kinds are codes;
// the words are written only by ir-words.mjs.
//
// A prop's or a decal's kind in the IR is a code of the decor rules' words (R.words); a kind the decor does not make (the Split Stone's
// wall) comes after them: the code `n + i` is CK_WORDS[i] when n is the number of words of the decor rules.
import { PATCH_WORDS } from './content-k.mjs';

export const IR_PROP_CAP = 2304;    // the props of a cell's IR: its decor window (1024 at most), reed clumps (1024) and set pieces' walls
export const IR_DECAL_CAP = 4096;   // the decals of a cell's area (the densest seeded cell holds about 1,500)
export const IR_REED_CAP = 64;      // the reed banks of a cell: as the hold's REED_CAP
export const IR_CLUMP_CAP = 1024;   // the reed clumps of a cell
export const IR_LIST_CAP = 16;      // the ways up, falls and earth banks of a cell: as the cell record's lists

export const PX = 48;               // pixels of the IR to a tile; a prop's foot is half a tile across and 47 pixels down
export const FOOT_X = 24;
export const FOOT_Y = 47;
export const REED_PX = 3;           // a reed bed's pixels to one of the reeds module's own: 16 a tile, 3 times 16 = 48
export const REED_PER_TILE = 16;
export const REED_BANK_SIZE = 3;    // a reed bank's width and height in the IR

// The clusters the lists tell their kinds by (the reference's `cluster`): a reed bed, a set piece's wall.
export const CLUSTER_REEDS = -3;
export const CLUSTER_SET = -5;

// The rules' patch words, which of them lie on a raised top (the reference tests the word's ending "-top").
export const PATCH_ON_TOP = Uint8Array.from(PATCH_WORDS, (word) => (word.endsWith('-top') ? 1 : 0));

// The words a landmark's record carries beside its kind (reference gen7/landmarks.mjs LM_PROP, LM_SLOT): the prop that has signed art,
// and the named empty slot of the art desk. Indexed by the landmark's kind code (landmarks-k.mjs LM_WORDS).
export const LM_PROP_WORDS = ['tree-hollow', null, null, null, null, null];
export const LM_SLOT_WORDS = ['landmark-hollow-tree', 'landmark-windstep-tree', 'landmark-split-stone', 'landmark-reedpool-island-stone',
  'landmark-watch-stone', 'landmark-great-root'];

// What the IR says of every cell the same way (reference irOf, seaIR).
export const IR_TYPE = 'meadow';
export const IR_TILESET = 'ninja-test';
