// The world turn's shares, each named once (the reference's regionTurn, index.html :4040-4058 of f901589). The reference asks
// `rng.chance(p)`: the draw over 2^32 below the double p. A draw is a whole number, so each share is kept as the first draw that fails it:
// ceil(p * 2^32). p * 2^32 is exact in a double (a power of two scales it), so "draw < threshold" gives the reference's answer for every
// draw (src/rules/dice.test.mjs proves the draws each side of each one).
export const TURN_COME_OUT = 515396076;      // 0.12: a creature in a cave comes out
export const TURN_TO_CAVE = 1288490189;      // 0.3: a creature of the kind that keeps the nest, on the gate's cell, goes into the cave
export const TURN_MOVES = 1932735284;        // 0.45: any other creature moves
export const TURN_HABITAT = 3435973837;      // 0.8: of the cells it may step to, those of its habitat are chosen from
export const TURN_STONE_CHARGES = 2576980378; // 0.6: a stone of a marked cell takes a charge
export const TURN_STONE_MIN = 3;             // a charge is at least this (a warm stone gives WARM_PULL)
export const TURN_HERD_SIZE = 3;             // a herd that surfaces has this many (HERD.SIZE) and up to two more (rg.int(3))
export const TURN_HERD_EXTRA = 3;
export const TURN_ARRIVE_GAP = 4;           // an arrival keeps more than this many steps (Manhattan) from every cell of the trail (:1401)

// The roam (index.html :4040-4050). The four ways a creature may step to are the walk's directions (data/walk.mjs), the reference's DIRS.
export const LAND_WATER = 4;                 // the reference's L.WATER: never stepped to
// the edges a step may cross with no partner along (the reference's EDGE.OPEN and EDGE.RAMP; a cliff edge needs the Probe's partner,
// none is along in the rewrite)
export const EDGE_OPEN = 0;
export const EDGE_CLIFF = 1;
export const LAND_CLIFF = 5;
export const LAND_OPEN = 0;                  // the land code of open ground: the Meadows' meadow, the Hills' heath
export const LAND_WOOD = 3;                  // the land code of the wood: also the word of open ground in the Tallwood
export const LAND_HEATH = 6;                 // a saved row's open ground written in the Hills (realm_land_written)

// The kind of place a turn's line names (the reference's PLACE_KIND, in the order of WORD_TURN_PLACE): the first four are the lands' own
// codes (meadow, pond, rock, wood); near a river and near a cliff are chosen first, by how close one lies to the middle of the cells.
export const TURN_PLACE_LANDS = 4;
export const TURN_PLACE_SHALLOWS = 4;
export const TURN_PLACE_CLIFF = 5;
export const TURN_PLACE_HEATH = 6;   // open ground in the Hills (rules/turn-news.mjs)
export const TURN_CLIFF_NEAR = 2;
export const TURN_RIVER_NEAR = 1;
export const EDGE_RAMP = 2;
export const CATCH_UP_MAX = 3;   // the world turns a land that was away catches up on coming back: the last three
