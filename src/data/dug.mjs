// What a Rupar leaves in a place on an expedition: one list for the whole expedition, each entry a kind (DUG_HOLE: the fresh hole she
// went down, DUG_WAY: a way she dug through a step face), the place's realm cell and the tile. The holes are written and read today; the
// dug ways come with her bank habit and her partner dig, in the same list and the same save format. The list is the expedition's: a set-out
// makes it empty. Plain numbers only, so each line has a C twin.
export const DUG_HOLE = 0;
export const DUG_WAY = 1;
// A way dug today, kept after a set-out: the wall is whole again, but she does not dig it again before the night.
export const DUG_DONE = 2;
export const DUG_WAYS_MAX = 96;          // the dug ways the list holds
export const DUG_HOLES_MAX = 64;         // the holes it holds: four a place, sixteen places
export const DUG_MAX = 160;              // DUG_WAYS_MAX + DUG_HOLES_MAX: the save's room, whichever kind fills it
export const DUG_WAIT = 3;               // her bank habit begins on an action that is a multiple of this: a moment after she stands there
export const DUG_PLACE_HOLES = 4;        // the holes one place holds: past that she flees

// The dug way's own steps where the storm's table takes it (pairs: the piece's colour, the colour it goes to), art's signed list: its
// browns stay earth in rain, not green and purple. The seam's and the grass's colours keep the storm table's own step.
export const DUG_WAY_RAIN = [
  12, 51, 13, 13, 52, 51, 53, 51, 57, 51, 61, 51, 62, 180, 68, 180, 70, 116,
  104, 13, 109, 51, 111, 53, 117, 180, 166, 51, 172, 51, 179, 51, 185, 53,
];
