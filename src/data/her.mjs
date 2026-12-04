// Her page: where each piece stands (the reference's drawHer and faceFrame, commit f901589, on its 450 x 600 screen) and the codes of what she says. Plain numbers only.

// Where a cell lies from the flag (the expedition's start cell), as the reference's bookFrom says it: at it, else the way of the longer of the two distances.
export const HER_FROM_FLAG = 0;
export const HER_FROM_NORTH = 1;
export const HER_FROM_EAST = 2;
export const HER_FROM_SOUTH = 3;
export const HER_FROM_WEST = 4;

// The state line (the reference's herState): none, fed today, asleep in her pod, her pod in the Case.
export const HER_STATE_NONE = 0;
export const HER_STATE_FED = 1;
export const HER_STATE_ASLEEP = 2;
export const HER_STATE_CASE = 3;

// Her own pod (the reference's S.own): none yet, lying at her bed, in the Case, gone home in a crate.
export const HER_POD_NONE = 0;
export const HER_POD_BED = 1;
export const HER_POD_CASE = 2;
export const HER_POD_HOME = 3;

// The frame the faces share: the paper page, its bound edge and the tabs.
export const FACE_PAGE_X = 6;
export const FACE_PAGE_Y = 62;
export const FACE_PAGE_W = 438;
export const FACE_PAGE_H = 496;
export const FACE_TAB_X = 12;
export const FACE_TAB_GAP = 6;
export const FACE_TAB_PAD = 13;

// Her page's own places.
export const HER_NAME_X = 22;
export const HER_NAME_Y = 74;
export const HER_RULE_Y = 104;
export const HER_CUT_X = 22;
export const HER_CUT_Y = 114;
export const HER_TEXT_X = 134;
export const HER_TEXT_Y = 116;
export const HER_TEXT_W = 296;
export const HER_LINE_H = 24;
export const HER_NAME_ROOM = 400;      // alone; 300 when more than one Loika is met
export const HER_NAME_ROOM_MANY = 300;
export const HER_LINES_MAX = 8;
// The reference's drawHer (f901589 index.html 6823-6852): the count "2 of 3" ends at x 430 on the name's row; her kind stands
// beside her name at y 80 when it fits in the room, else it takes the first row of the text column; her own pod waits below
// the text, never above y 214 (under her picture), as a clay dot of radius 7 at x 30 and its line at x 46.
export const HER_COUNT_X = 430;
export const HER_COUNT_Y = 80;
export const HER_KIND_Y = 80;
export const HER_KIND_GAP = 16;        // between her name and her kind
export const HER_KIND_ROOM = 430;      // the room for the kind beside the name; 340 when several are met (the count takes the right)
export const HER_KIND_ROOM_MANY = 340;
export const HER_POD_MIN_Y = 214;
export const HER_POD_GAP = 2;
export const HER_POD_DOT_X = 30;
export const HER_POD_DOT_DY = 9;
export const HER_POD_TEXT_X = 46;
// What he has been shown of her habits (the reference's drawHer, 6841-6849): a block of 46 for each habit noted, in the order shake, calm,
// sleep: its name at x 22, the keepsake's word ending at x 430, and under them three squares of 10 (filled teal when got, else a clay
// ring) each followed by its word, 26 below the name (the word 22 below it, 16 right of its square, 18 before the next square).
export const HER_BLOCK_MAX = 3;
// A bit of her page's record of a habit (above REC_KEPT's 16): her keepsake of it is still in the Case.
export const HER_HABIT_HELD = 32;
export const HER_BLOCK_X = 22;
export const HER_BLOCK_RIGHT = 430;
export const HER_BLOCK_STEP = 46;
export const HER_BLOCK_SQUARE_X = 30;
export const HER_BLOCK_SQUARE_Y = 26;
export const HER_BLOCK_SQUARE = 10;
export const HER_BLOCK_WORD_DX = 16;
export const HER_BLOCK_WORD_DY = 22;
export const HER_BLOCK_GAP = 18;
// Where she keeps (the reference's drawHer, 6853-6858): the header at x 22, a sand rule 22 below it, then a row for each haunt every 24,
// drawn no lower than y 542; the day's picture of the row's
// first part stands at x 22 (28 x 28, 4 above the row), the words at x 58 within 330.
export const HER_KEEP_X = 22;
export const HER_KEEP_ROW_X = 58;
export const HER_KEEP_ROW_ROOM = 330;
export const HER_KEEP_PAW_X = 408;
export const HER_KEEP_LINE_H = 24;
export const HER_KEEP_END_Y = 542;
