// Where a creature stands, as the lines that tell of one he cannot see say it (the reference's whereWord, logic/creatures.mjs :16-24): the
// first thing near it, else the side of him it is on. The numbers index data/ease-words.mjs WORD_WHERE. WHERE_SIDE starts nine words, one
// for each pair of north-south (none, north, south) and east-west (none, east, west): WHERE_SIDE + 3 * north-south + east-west.
export const WHERE_OVERHANG = 0;   // on the overhang's shelter or one tile from it
export const WHERE_TREE = 1;       // a trunk within WHERE_NEAR_TREE
export const WHERE_BUSH = 2;       // a bush within WHERE_NEAR_FEAT
export const WHERE_HOLE = 3;       // a hole of a cave's floor within WHERE_NEAR_FEAT
export const WHERE_WATER = 4;      // water, shallow or deep, within WHERE_NEAR_WATER
export const WHERE_SIDE = 5;       // none of them: "to the east" and its kin

export const WHERE_NEAR_TREE = 1;
export const WHERE_NEAR_FEAT = 2;
export const WHERE_NEAR_WATER = 2;
export const WHERE_FAR_SIDE = 2;   // a side is named when it is more than this many tiles off him in that direction
