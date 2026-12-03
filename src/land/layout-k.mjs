// The layout's constants (reference: logic/world.mjs T, T_BLOCK, L; logic/rim.mjs RIM_BIT; gen7/adapt7.mjs). A table of constants: it has
// no test of its own.

export const LAND_W = 24;   // the page's cell, inside the baked place's one-tile apron (26 x 30)
export const LAND_H = 28;
export const LAND_NP = LAND_W * LAND_H;

// the tile kinds, in the reference's order (the word of a kind is its index in LAND_T_NAMES: the baker's tables use the words)
export const LAND_T_NAMES = ['GRASS', 'TALL', 'FLOWERS', 'DARK', 'SAND', 'WATER', 'REEDS', 'ROCK', 'TRUNK', 'CLIFF', 'CFLOOR', 'CWALL', 'STEP', 'DEEP', 'ISLE', 'FACE', 'LIP', 'STAIR', 'APRON', 'WADE', 'SCREE', 'BANK'];
export const T_GRASS = 0;
export const T_TALL = 1;
export const T_DARK = 3;
export const T_SAND = 4;
export const T_WATER = 5;
export const T_ROCK = 7;
export const T_TRUNK = 8;
export const T_CLIFF = 9;
export const T_CWALL = 11;
export const T_STEP = 12;
export const T_DEEP = 13;
export const T_ISLE = 14;
export const T_WADE = 19;
export const T_SCREE = 20;
// 1 where a tile kind blocks a step (15 to 18 are generator 2's: faces and lips block, stairs and aprons walk; 19 to 21 block until a
// partner crosses them)
export const T_BLOCK = [0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1];

// the region's land kinds the layout reads
export const L_ROCK = 2;
export const L_WOOD = 3;

export const BANK_EI = 1 << 20;   // a tile bank's id base: a dug id at or above it is a bank's
export const BANK_ROWS = 4;       // the lip and the three face rows
export const SLAB_EVERY = 5;      // about one place in five lays a slab
export const RING_DEPTH = 2;      // tiles in from a side the range haze or a closed side's thicket takes
export const CROWN_MARGIN = 6;    // pixels at 48 px round a crown's box that still count as under it
export const PLACE_SEARCH = 8;    // how far a thing moves to the nearest tile that passes

// the sides: a code is the bit's place, so the shut set is the four bits N 1, S 2, W 4, E 8
export const SIDE_N = 0;
export const SIDE_S = 1;
export const SIDE_W = 2;
export const SIDE_E = 3;
export const SIDE_WORDS = ['N', 'S', 'W', 'E'];
export const SIDE_DIR = ['up', 'down', 'left', 'right'];   // the step out of a side's way in

// the four steps of a flood, in the reference's order (right, left, down, up), with the rim bit of each step (logic/rim.mjs RIM_BIT: up 1,
// down 2, left 4, right 8)
export const STEP_DX = [1, -1, 0, 0];
export const STEP_DY = [0, 0, 1, -1];
export const STEP_RIM = [8, 4, 2, 1];

// the props fruit may be pressed on besides every tree's trunk
export const PRESS_PROPS = ['boulder-a', 'boulder-a-m', 'split-stone'];
// the set pieces the page draws with a signed picture: none yet ('heart-slab' is a named empty slot)
export const DRAWN_PIECES = [];

// the kinds of a feature: the letter of its id and its place in the counters
export const FEAT_KINDS = ['b', 'u', 'k', 'n'];
export const FIND_FEAT = { fruit: 'b', dew: 'u', stone: 'k', material: 'n' };
