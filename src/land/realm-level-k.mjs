// The numbers the realm's water and levels read, copied from the reference at f901589 (prototypes/exploration/src/):
//   logic/world.mjs:13    L = { MEADOW: 0, POND: 1, ROCK: 2, WOOD: 3, WATER: 4, CLIFF: 5 }: the land codes (CLIFF is not made by the
// realm)
//   logic/world.mjs:68    G2.ZONE_MIN = 4, G2.SADDLE_SCANS = 64, G2.WOOD_N = 80, G2.ROCK_N = 48
//   gen7/world.mjs:177    NB8, the eight neighbours, clockwise from north; SIDES, the four sides north, east, south, west
//   gen7/world.mjs:239,215 the join's rounds (8) and the small zones' rounds (4)
//   gen7/world.mjs:289    EDIT = 0.16, EDIT_CUT = 0.9 (what e0 is moved past the height)

export const L_MEADOW = 0;
export const L_POND = 1;
export const L_ROCK = 2;
export const L_WOOD = 3;
export const L_WATER = 4;

export const ZONE_MIN = 4;
export const SADDLE_SCANS = 64;
export const MERGE_ROUNDS = 4;
export const JOIN_ROUNDS = 8;
export const EDIT = 0.16;
export const EDIT_CUT = 0.9;

export const NB8_DX = Int8Array.of(0, 1, 1, 1, 0, -1, -1, -1);
export const NB8_DY = Int8Array.of(-1, -1, 0, 1, 1, 1, 0, -1);
export const SIDE_DX = Int8Array.of(0, 1, 0, -1);
export const SIDE_DY = Int8Array.of(-1, 0, 1, 0);
