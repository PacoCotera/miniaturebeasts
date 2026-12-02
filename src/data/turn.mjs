// The world turn's shares, each named once (the reference's regionTurn, index.html :4040-4058 of f901589). The reference asks `rng.chance(p)`: the draw over 2^32 below the double p. A draw is a whole
// number, so each share is kept as the first draw that fails it: ceil(p * 2^32). p * 2^32 is exact in a double (a power of two scales it), so "draw < threshold" gives the reference's answer for every draw
// (src/rules/dice.test.mjs proves the draws each side of each one).
export const TURN_COME_OUT = 515396076;      // 0.12: a creature in a cave comes out
export const TURN_TO_CAVE = 1288490189;      // 0.3: a kind-1 creature on the gate's cell goes into the cave
export const TURN_MOVES = 1932735284;        // 0.45: any other creature moves
export const TURN_HABITAT = 3435973837;      // 0.8: of the cells it may step to, those of its habitat are chosen from
export const TURN_STONE_CHARGES = 2576980378; // 0.6: a stone of a marked cell takes a charge
export const TURN_STONE_MIN = 2;             // a charge is at least this

// The roam (index.html :4040-4050). The four ways a creature may step to, in the order of the reference's DIRS: up, down, left, right.
export const ROAM_DX = [0, 0, -1, 1];
export const ROAM_DY = [-1, 1, 0, 0];
export const ROAM_KIND_GATE = 1;             // the kind that goes into the cave on the gate's cell
export const LAND_WATER = 4;                 // the reference's L.WATER: never stepped to
export const EDGE_OPEN = 0;                  // the edges a step may cross with no partner along (the reference's EDGE.OPEN and EDGE.RAMP; a cliff edge needs the Probe's partner, none is along in the rewrite)
export const EDGE_RAMP = 2;
// The land kinds each of the 20 kinds lives in (the reference's SPECIES[sp].hab, read from its page): one bit for each land kind (L code 0 meadow .. 3 wood), so 3 is meadow and pond.
export const ROAM_HAB = [3, 12, 11, 8, 9, 9, 4, 1, 8, 2, 8, 1, 6, 2, 1, 4, 1, 5, 2, 8];
