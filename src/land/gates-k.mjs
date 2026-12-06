// The numbers of the three window passes that read the seed's context: the gates, the pond causeways and the thicket gaps (reference
// gen7/place.mjs lines 68 and 378-594), copied at f901589.

// The window a cell's passes run on, in cells: the cell and two cells each side, three above and below. HX and HY are the centre.
export const WIN_X = 7;
export const WIN_Y = 9;
export const HX = 3;
export const HY = 4;

// The gates: how far a gate runs into a cell on each side of an edge.
export const GATE_DEPTH = 14;

// The pond causeways: a shore of fewer tiles than this is no shore; the ring of cells read round the pond cell; the cell's outer rings
// and its middle block that are never cut.
export const SHORE_MIN = 30;
export const POND_OUTER = 2;
export const POND_MID_LO = 3;       // the middle block starts this far left of and above the cell's centre tile
export const POND_MID_HI = 5;       // and ends this far right of and below it (8 x 8)
export const POND_COMP_CAP = 3024;  // the most components of a 3 x 3 cell area (half its tiles: a chequerboard)

// The thicket gaps.
export const GAP_MAX = 10;          // a gap runs through at most this many rings of thicket
export const GAP_SMALL = 1500;      // a part of walkable ground of this many tiles or fewer is a pocket
export const GAP_ANCHOR = 200;      // a part of this many tiles or more is no pocket where it goes on beyond the window
export const GAP_RUN = 4;           // a gap's thicket edge may run straight for this many tiles
export const GAP_NOTCH_ROUNDS = 6;  // the notches and the lone tiles are settled over at most this many rounds
export const GAP_WAYUP_CAP = 128;   // the way-ups the gaps read in one window
export const GAP_COST_WANDER = 2.4; // the deer path's step costs 1 plus this much of the scrub noise
export const GAP_EPS = 1e-9;        // the path's costs differ by more than this to count as better
export const GAP_NOISE_DX = 31;     // the width noise is read at the tile moved by these
export const GAP_NOISE_DY = -17;
export const GAP_WIDE_AT = 0.05;    // the width noise above which the path is cut 3 tiles wide
