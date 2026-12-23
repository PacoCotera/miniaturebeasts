// The numbers of a place record (docs/place-format-3.md), read by the writer (land/place-pack.mjs) and by the reader (store/place.mjs)
// so the two cannot drift. Little-endian, format 4 (docs/place-format-3.md, 'Format 4'). Offsets are from the first byte; a section
// starts on a multiple of 4.
export const PLACE_MAGIC = [0x4d, 0x42, 0x50, 0x4c];   // the letters MBPL
export const PLACE_FORMAT = 4;

export const PLACE_W = 24;               // tiles across the walk grid
export const PLACE_H = 28;               // tiles down
export const PLACE_FIT_MAX = 16;         // fits in a record: the grid's own and the fifteen sets that shut a side (data/fit.mjs FIT_MAX)
export const PLACE_BY_N = 16;            // sets of shut sides, the length of fit_by (data/fit.mjs FIT_SETS)
export const PLACE_EMPTY = 65535;        // the ground's tile number for no tile

// The header, 80 bytes: a field's offset.
export const PLACE_HEADER = 80;
export const PLACE_AT_FORMAT = 4;        // 2 bytes
export const PLACE_AT_CELL = 6;          // 2
export const PLACE_AT_SEED = 8;          // 4
export const PLACE_AT_BYTES = 12;        // 4: the record's whole length
export const PLACE_AT_W = 16;
export const PLACE_AT_H = 17;
export const PLACE_AT_APRON = 18;
export const PLACE_AT_LAYER_N = 19;      // ground layers
export const PLACE_AT_GROUND = 20;       // the ground of a pod's shell: GROUND_* of data/hold.mjs
export const PLACE_AT_SPAWN_X = 21;
export const PLACE_AT_SPAWN_Y = 22;
export const PLACE_AT_FIT_N = 23;
export const PLACE_AT_COMP_SIDE = 24;    // 4 bytes, by side
export const PLACE_AT_DECAL_N = 28;      // 2
export const PLACE_AT_PROP_N = 30;       // 2
export const PLACE_AT_CROWN_N = 32;      // 2
export const PLACE_AT_OPEN_N = 34;       // 1
export const PLACE_AT_AREA_N = 35;       // 1: the spawn areas, 0 to PLACE_AREA_MAX
export const PLACE_AT_FIT_BY = 36;       // 16 bytes
export const PLACE_START_GRID = 52;      // 4 bytes each: where each section starts (at_grid .. at_fit)
export const PLACE_START_GROUND = 56;
export const PLACE_START_DECAL = 60;
export const PLACE_START_PROP = 64;
export const PLACE_START_CROWN = 68;
export const PLACE_START_OPEN = 72;
export const PLACE_START_FIT = 76;

// The sides, as an opening and comp_side hold them. They are numbered as the walk's directions are (data/walk.mjs DIR_UP, DIR_DOWN,
// DIR_LEFT, DIR_RIGHT), so a side is also the direction it faces: the rules step across a side with it.
export const PLACE_SIDE_N = 0;
export const PLACE_SIDE_S = 1;
export const PLACE_SIDE_W = 2;
export const PLACE_SIDE_E = 3;
export const PLACE_SIDES = 4;

// The grid: nine layers of w * h bytes, in this order.
export const PLACE_GRID_TILES = 0;
export const PLACE_GRID_REACH = 1;
export const PLACE_GRID_CLEAR = 2;
export const PLACE_GRID_SHELTER = 3;
export const PLACE_GRID_PRESS = 4;
export const PLACE_GRID_STEEP = 5;
export const PLACE_GRID_RIM = 6;
export const PLACE_GRID_COMP = 7;
export const PLACE_GRID_RAISED = 8;
export const PLACE_GRID_LAYERS = 9;

// The bytes of one entry of a list: decals x, y, kind; props x, y, sort, kind; crowns x, y, kind; openings side, from, to.
export const PLACE_DECAL_BYTES = 5;
export const PLACE_PROP_BYTES = 7;
export const PLACE_CROWN_BYTES = 5;
export const PLACE_OPEN_BYTES = 3;

// The spawn areas follow the openings and have no start of their own in the header: they start where the openings' padded bytes end, and
// the fits start where the areas' padded bytes end. An area is x, y, w, h and kind, a byte each, all the x first, then all the y, and so
// on; the kind is the species' number (land/life-k.mjs LIFE_KIND_NAMES, the game's SP_ORDER). A place holds one area a kind it lives
// with, and the land maker gives a place at most PLACE_AREA_MAX (4) kinds, though the home list holds up to five (HOME_KINDS_MAX).
export const PLACE_AREA_BYTES = 5;
export const PLACE_AREA_MAX = 4;

// The bare tiles follow the spawn areas (no start in the header either) and the fits follow them: a bit a tile of the walk grid, tile i in
// bit (i & 7) of byte (i >> 3), set where the reference's terrain there is sand, path or earth (land/terrain-k.mjs TV_SAND, TV_PATH,
// TV_EARTH). The strike mark's pick reads it (rules/strike.mjs). 672 tiles are 84 bytes, a multiple of 4.
export const PLACE_BARE_BYTES = (PLACE_W * PLACE_H) / 8;

// The fits: a table of PLACE_FIT_ENTRY bytes an entry (where the fit's lists start, 4; feat_n, find_n, pod_n, 1 each; 0), then each fit's
// fifteen byte arrays in this order: the ten of feat_n, the three of find_n, the two of pod_n.
export const PLACE_FIT_ENTRY = 8;
export const PLACE_FIT_KIND = 0;
export const PLACE_FIT_ID = 1;
export const PLACE_FIT_X = 2;
export const PLACE_FIT_Y = 3;
export const PLACE_FIT_UNDER = 4;
export const PLACE_FIT_CH = 5;
export const PLACE_FIT_FULL = 6;
export const PLACE_FIT_HOLLOW = 7;
export const PLACE_FIT_GLASS = 8;
export const PLACE_FIT_AGE = 9;
export const PLACE_FIT_FIND_X = 10;
export const PLACE_FIT_FIND_Y = 11;
export const PLACE_FIT_FIND_PEARL = 12;
export const PLACE_FIT_POD_X = 13;
export const PLACE_FIT_POD_Y = 14;
export const PLACE_FIT_ARRAYS = 15;
export const PLACE_FIT_FEAT_ARRAYS = 10;
export const PLACE_FIT_FIND_ARRAYS = 3;
