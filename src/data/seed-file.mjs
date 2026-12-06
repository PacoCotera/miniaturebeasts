// The numbers of the seed's four packs (docs/place-format-2.md, 'The seed's other files'), read by the writer (land/seed-pack.mjs) and by
// the readers (store/realm.mjs, roam.mjs, stones.mjs, creatures.mjs) so the two cannot drift. Each file is a pack of docs/art-format.md
// (the family numbers are PACK_REALM and its three in data/pack-file.mjs) and each table below is one of its entries, in this order. A
// table's width is the bytes a number takes; a thing a cell has is a table of MAP_CELLS (or 4, 16 or 17 a cell), and a list of lists is
// two tables: where each list starts (one more number than lists) and the numbers end to end.

// A file's few single numbers: the seed, and for the roam the gate. Four bytes each.
export const SEED_HEAD_WIDE = 4;

// realm.bin: the map of one seed and its start places.
export const REALM_T_HEAD = 0;            // 4 bytes: the seed
export const REALM_T_LAND = 1;            // 1: the land kind of each cell
export const REALM_T_PASS = 2;            // 1: 1 where a place can be stood in
export const REALM_T_ISLAND = 3;          // 1
export const REALM_T_WATER = 4;           // 1
export const REALM_T_BLOCKS = 5;          // 1: MAP_BLOCKS palette numbers a cell, cell by cell
export const REALM_T_FADE = 6;            // 1: the faded table of the core colours
export const REALM_T_START = 7;           // 2: the cell of each start place, in the order the first start offers them
export const REALM_T_REACH_AT = 8;        // 2: where each start's reached cells begin in REALM_T_REACH (one more number than starts)
export const REALM_T_REACH = 9;           // 2: the cells every start reaches, end to end
export const REALM_T_NAMED_AT = 10;       // 2: as REALM_T_REACH_AT, for the cells a start names
export const REALM_T_NAMED = 11;          // 2
export const REALM_T_COLOURS = 12;        // 1: the palette numbers of REALM_COLOURS, in that order
export const REALM_TABLES = 13;
// The colours the game reads, in the order of REALM_T_COLOURS.
export const REALM_COLOURS = ['ink', 'night', 'void', 'sea', 'slate', 'bone', 'orange', 'amber', 'cream', 'white', 'stone'];

// manifest.bin: what each cell holds, by cell (a cell with no place has 0 in every table and no Loika).
export const MANIFEST_T_HEAD = 0;         // 4 bytes: the seed
export const MANIFEST_T_HAS = 1;          // 1: 1 where the seed has a place
export const MANIFEST_T_SIDES = 2;        // 1: the kind of each side N, S, W, E, four a cell (0 open)
export const MANIFEST_T_WAYS = 3;         // 2: one number a cell, bit i set where the place's way in number i is open
export const MANIFEST_T_LOIKA_AT = 4;     // 2: where each cell's Loikas begin in MANIFEST_T_LOIKA (one more number than cells)
export const MANIFEST_T_LOIKA = 5;        // 2: the Loikas' ids, end to end
export const MANIFEST_TABLES = 6;
export const MANIFEST_WAYS_BITS = 16;     // the openings a place may have: the bits of a MANIFEST_T_WAYS number

// roam.bin: the creatures' roads and the realm's list of a new game.
export const ROAM_T_HEAD = 0;             // 4 bytes: the seed, then the gate's cell
export const ROAM_T_EDGE = 1;             // 1: the kind of each cell edge, 2 a cell
export const ROAM_T_CREATURES = 2;        // 2: ROAM_FIELDS numbers a creature, creature by creature
export const ROAM_TABLES = 3;
export const ROAM_FIELDS = 7;             // id, kind, cell, in a cave, bold in hundredths, s, young
export const ROAM_F_KIND = 1;             // a creature's kind: the field of ROAM_FIELDS

// stones.bin: the stones of every place of a seed, as state/stones.mjs holds them.
export const STONES_T_HEAD = 0;           // 4 bytes: the seed
export const STONES_T_HAS = 1;            // 1: 1 for a cell with a stone in some fit
export const STONES_T_W = 2;              // 1: the place's width and height
export const STONES_T_H = 3;              // 1
export const STONES_T_SIDES = 4;          // 1: the manifest's kind of each side, four a cell
export const STONES_T_BY = 5;             // 1: the fit each set of shut sides picks, STONES_FIT_SETS a cell
export const STONES_T_FIT_N = 6;          // 1: how many fits the place has
export const STONES_T_FIRST = 7;          // 2: fit f of cell c holds the stones first[c * (STONES_FIT_SETS + 1) + f] up to the next number
export const STONES_T_ID = 8;             // 1: the stone's number
export const STONES_T_X = 9;              // 1
export const STONES_T_Y = 10;             // 1
export const STONES_T_CH = 11;            // 1: the charge it was made with
export const STONES_TABLES = 12;
