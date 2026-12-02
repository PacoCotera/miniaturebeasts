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
