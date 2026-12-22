// What a Rupar leaves in a place on an expedition: one list for the whole expedition, each entry a kind (DUG_HOLE: the fresh hole she
// went down, DUG_WAY: a way she dug through a step face), the place's realm cell and the tile. The holes are written and read today; the
// dug ways come with her bank habit and her partner dig, in the same list and the same save format. The list is the expedition's: a set-out
// makes it empty. Plain numbers only, so each line has a C twin.
export const DUG_HOLE = 0;
export const DUG_WAY = 1;
export const DUG_DONE = 2;               // a way dug today, kept after a set-out: the wall is whole again, but she does not dig it again before the night
export const DUG_WAYS_MAX = 96;          // the dug ways the list holds
export const DUG_HOLES_MAX = 64;         // the holes it holds: four a place, sixteen places
export const DUG_MAX = 160;              // DUG_WAYS_MAX + DUG_HOLES_MAX: the save's room, whichever kind fills it
export const DUG_BEATS = 3;              // the digs that open a way: each is one action of hers
export const DUG_WAIT = 3;               // she begins on an action that is a multiple of this, a moment after she stands at her bank
// The creature state of a Rupar that digs her way up a bank (after ST_GLOW of data/creatures.mjs): cr_t is the digs she has left.
export const ST_DIG = 16;
export const DUG_SEATS = 16;             // the creatures a place keeps (CR_MAX of data/creatures.mjs): the page's dig clocks, one each
export const DUG_PLACE_HOLES = 4;        // the holes one place holds: past that she flees
