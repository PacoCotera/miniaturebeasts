// What a Rupar leaves in a place on an expedition: one list for the whole expedition, each entry a kind (DUG_HOLE: the fresh hole she
// went down, DUG_WAY: a way she dug through a step face), the place's realm cell and the tile. The holes are written and read today; the
// dug ways come with her bank habit and her partner dig, in the same list and the same save format. The list is the expedition's: a set-out
// makes it empty. Plain numbers only, so each line has a C twin.
export const DUG_HOLE = 0;
export const DUG_WAY = 1;
export const DUG_WAYS_MAX = 96;          // the dug ways the list holds
export const DUG_HOLES_MAX = 64;         // the holes it holds: four a place, sixteen places
export const DUG_MAX = 160;              // DUG_WAYS_MAX + DUG_HOLES_MAX: the save's room, whichever kind fills it
export const DUG_PLACE_HOLES = 4;        // the holes one place holds: past that she flees
