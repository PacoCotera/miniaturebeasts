// "Find a kind" (data-1): on the start screen of an expedition or in the field, for FIND_PRICE Data the Map shows where a kind he knows is
// today in this land. The kind picked is the expedition's (game.find_kind, FIND_NONE for none); the answers of rules/probe.mjs find_pick.
export const FIND_PRICE = 3;
export const FIND_NONE = -1;
export const FIND_DONE = 1;     // the kind is picked and the price is taken
export const FIND_EMPTY = 2;    // the kind has no place in this land today: nothing is taken
export const FIND_SHORT = 3;    // too little Data: nothing is taken
export const FIND_FRAME_RGB = 0xf7e7c6;   // the frame round a marked kind's mini: cream, 2 px, as 0xRRGGBB
export const FIND_EDGE_RGB = 0x141b1b;    // its 1 px edge, inside and outside: the darkest colour of the walk palette
