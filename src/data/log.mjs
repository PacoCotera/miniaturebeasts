// The Log's entries (the reference's S.book): one row for each thing that happened on a walk, written at the moment it happens; the last
// BOOK_DAYS days (expeditions) are kept. The rewrite writes the one kind the walk has so far, a Loika met and named; a row of a save can
// also be she took fruit from his hand; the others (prints read, a habit noted, crept near, a find from her) come with the creatures' acts.
export const BOOK_MAX = 32;       // rows kept
export const BOOK_DAYS = 3;       // days kept: the walk's own number and the two before it
export const BOOK_PRINTS = 0;
export const BOOK_MET = 1;
export const BOOK_HABIT = 2;
export const BOOK_NEAR = 3;
export const BOOK_FIND = 4;
export const BOOK_FED = 5;         // she took fruit from his hand; read from a save (the converter), not written by the walk yet
// Where from the flag (the expedition's start cell), as the reference's bookFrom: at it, or the way the cell lies from it.
export const FROM_FLAG = 0;
export const FROM_NORTH = 1;
export const FROM_EAST = 2;
export const FROM_SOUTH = 3;
export const FROM_WEST = 4;
// The page's room for entries: the Log's page runs from LOG_Y0 to LOG_Y1 (screen y).
export const LOG_Y0 = 114;
export const LOG_Y1 = 520;
