// Constants of the expedition: the realm's map, the screens an expedition passes through, the light a step costs, and the codes of what a
// crossing says. Plain numbers, each with a C twin.

// The realm of a seed is MAP_W x MAP_H cells; a cell holds one place. The map's own sizes are
// data/mapfile.mjs's (the land's pictures) and data/map.mjs's.
export const MAP_W = 16;
export const MAP_H = 20;
export const MAP_CELLS = 320;
// a record for each cell and one more for "no place" (state/place.mjs): what the game keeps before he is in a place
export const PLACE_RECS = MAP_CELLS + 1;
export const MAP_BLOCKS = 16;      // 4 x 4 blocks of palette numbers a cell, what the page paints the map from
export const CORE_COLOURS = 48;

// The reach view, the screen between the start map and a place: the square of cells round the start that the Probe reaches.
export const REACH_MAX = 25;
export const START_MAX = 8;
export const NAMED_MAX = 64;       // the cells a Call's wave may lift next door: the reach and the water it names

// How many places the game holds at once, as slots. Each slot keeps its own veil rows, its explored flag and what its bushes hold while the
// explorer is elsewhere.
// places are fetched as a walk comes to them and kept for the session: up to every cell of the realm (an old save of his stands in
// up to 27 of its own)
export const PLACES_MAX = MAP_CELLS;

// The screen the explorer is on. The reference's phases 'place' (the start map), 'map' (the reach view) and 'patch' (in a place).
export const PHASE_START = 0;
export const PHASE_MAP = 1;
export const PHASE_PLACE = 2;

// A step out of a place across its edge, or from cell to cell on the reach view, costs the day's COST_MAP_STEP (data/day.mjs, 10 light,
// the reference's DAY.mapStep).
