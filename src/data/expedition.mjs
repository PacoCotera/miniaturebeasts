// Constants of step 3: the realm's map, the screens an expedition passes through, the light a step costs, and the codes of what a crossing says. Plain numbers, each with a C twin.

// The realm of a seed is MAP_W x MAP_H cells; a cell holds one place. The map is drawn 26 px a cell, 416 x 520, at the corner the page's map has it.
export const MAP_W = 16;
export const MAP_H = 20;
export const MAP_CELLS = 320;
export const MAP_CELL_PX = 26;
export const MAP_X = 17;
export const MAP_Y = 38;
export const MAP_BLOCKS = 16;      // 4 x 4 blocks of palette numbers a cell, what the page paints the map from
export const MAP_PICTURE_W = 416;
export const MAP_PICTURE_H = 520;
export const CORE_COLOURS = 48;

// The reach view, the screen between the start map and a place: the square of cells round the start that the Probe reaches, 72 px a cell while it is five wide or less.
export const REACH_CELL_PX = 72;
export const REACH_MAX = 25;
export const REACH_TOP = 36;       // the page's VIEW_Y + 4
export const START_MAX = 8;
export const NAMED_MAX = 64;       // the cells a Call's wave may lift next door: the reach and the water it names

// How many places the game holds at once, as slots. Each slot keeps its own veil rows, its explored flag and what its bushes hold while the explorer is elsewhere.
export const PLACES_MAX = 32;   // step 8: an old save of his stands in up to 27 places of its own (the largest of the pack's 55)

// The screen the explorer is on. The reference's phases 'place' (the start map), 'map' (the reach view) and 'patch' (in a place).
export const PHASE_START = 0;
export const PHASE_MAP = 1;
export const PHASE_PLACE = 2;

// A step out of a place across its edge, or from cell to cell on the reach view, costs the day's COST_MAP_STEP (data/day.mjs, 10 light, the reference's DAY.mapStep).

// Events.
export const EV_SET_OUT = 60;       // a = the start cell
export const EV_ENTERED = 61;       // a = the cell, b = 1 the first time he is in it
export const EV_CROSSED = 62;       // a = the cell he left, b = the cell he is in
export const EV_MAP_STEP = 63;      // a = the cell he left, b = the cell he is in

// What the message box says about an edge or the map. A code, with the numbers in msg_a and msg_b where it has any.
export const MSG_RANGE = 60;       // past the Probe's reach
export const MSG_NOT_ABOARD = 61;  // land the rewrite does not hold yet
export const MSG_CROSS_STEEP = 62; // the tile across the edge does not walk and is not one a word names: "Cliff · too steep · no stairs this way"
export const MSG_PLACE_NAMED = 63; // the place's name, the first time he is in it
export const MSG_START_UNSEEN = 64;
export const MSG_SHORE = 65;       // the realm's border
export const MSG_NEXT_DOOR = 66;   // the Call's round reached into a cell next door

// The check button's label on the maps.
export const CHECK_SET_OUT = 20;    // on a start place: set out
export const CHECK_ENTER = 21;      // on the reach view: go into the place

// What the bottom line says while the next step crosses into the next place.
export const LINE_NONE = 0;
export const LINE_EDGE_COST = 1;
