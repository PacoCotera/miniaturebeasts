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
export const BOOK_LIES = 7;        // a cassette came to lie by her bed: `who` holds the owner's realm id
export const BOOK_KIND = 6;        // a kind with no names, met for the first time on the walk: `who` holds the kind (a species number)
// A note's row says what the Log's line needs in the row's `when` byte (a prints row's byte is its time; no row is both). A BOOK_HABIT row
// (a far or mid note; a near one is BOOK_NEAR) holds 1 + the bits below; a BOOK_FIND row holds the keepsake's item (data/hold.mjs ITEM_*).
export const LOG_NOTE_SLEEP = 1;   // the habit is sleep (else a plain sight)
export const LOG_NOTE_MID = 2;     // the range is mid (else far)
export const LOG_NOTE_GAVE = 4;    // the note gave what its range gives (else the shape only)
export const LOG_NOTE_SHAKE = 8;   // the habit is shake (never with sleep or calm)
export const LOG_NOTE_CALM = 16;   // the habit is calm (never with sleep or shake)
// The bit of each habit by its code (data/habit.mjs: none, sleep, calm, shake); a plain sight has none.
export const LOG_NOTE_OF_HAB = [0, LOG_NOTE_SLEEP, LOG_NOTE_CALM, LOG_NOTE_SHAKE];
export const LOG_NOTE_MAX =1 + LOG_NOTE_CALM + LOG_NOTE_MID + LOG_NOTE_GAVE;   // the most a BOOK_HABIT row's byte holds
// Where from the flag (the expedition's start cell), as the reference's bookFrom: at it, or the way the cell lies from it.
export const FROM_FLAG = 0;
export const FROM_NORTH = 1;
export const FROM_EAST = 2;
export const FROM_SOUTH = 3;
export const FROM_WEST = 4;
// The page's room for entries: the Log's page runs from LOG_Y0 to LOG_Y1 (screen y).
export const LOG_Y0 = 114;
export const LOG_Y1 = 520;
// The paper page the Log and her page share (the reference's faceFrame).
export const FACE_PAGE_X = 6;
export const FACE_PAGE_Y = 62;
export const FACE_PAGE_W = 438;
export const FACE_PAGE_H = 496;
