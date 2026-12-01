// Constants of the walk: the screen contract, directions, the reasons a press is refused, the action and event codes, the fixed sizes of the records.
// Plain numbers only, so each line has a C twin (#define or enum).

// The screen: 450 x 600, a top bar of 32, the view of 532, the bottom line of 36; one tile is 48 px.
export const SCREEN_W = 450;
export const SCREEN_H = 600;
export const BAR_H = 32;
export const VIEW_W = 450;
export const VIEW_H = 532;
export const LINE_H = 36;
export const TILE = 48;

// Fixed sizes: a place of the Companion is at most this many tiles; its picture has the apron of one tile round it (the page's tile 0, 0 is the picture's tile 1, 1).
export const PLACE_MAX_W = 28;
export const PLACE_MAX_H = 32;
export const APRON = 1;
export const PROP_MAX = 512;
export const CROWN_MAX = 512;
export const PAWN_FRAMES = 6;
export const PAWN_SIZE = 32;

// A prop sorts against the pawn by its foot: the reference's page y of a prop is its baked sortY less the apron and 43 px (places/src/page.mjs propItems).
export const PROP_SORT_BIAS = 43;

// Where the explorer stands on arriving in the test place (seed 1, cell 29): the tile the reference's own entry gives. The entry rule itself is step 3's.
export const WALK_START_X = 12;
export const WALK_START_Y = 25;
export const WALK_START_FACING = 0;   // up (DIR_UP)

// Directions, in the order the baked rim bits are written.
export const DIR_UP = 0;
export const DIR_DOWN = 1;
export const DIR_LEFT = 2;
export const DIR_RIGHT = 3;
export const DIR_COUNT = 4;
export const DIR_DX = [0, 0, -1, 1];
export const DIR_DY = [-1, 1, 0, 0];

// Why a press did not move the pawn. The codes are the replay's words for it.
export const WHY_OPEN = 0;      // it moved
export const WHY_EDGE = 1;      // it is the place's edge: crossing it is step 3's, here the pawn stays
export const WHY_LINE = 2;      // past a range line or into a closed opening
export const WHY_RIM = 3;       // across a drawn rim line
export const WHY_BLOCKED = 4;   // water, rock, a trunk, a prop: the tile does not take him

// What the player can ask for, as input hands it on.
export const ACT_NONE = 0;
export const ACT_UP = 1;
export const ACT_DOWN = 2;
export const ACT_LEFT = 3;
export const ACT_RIGHT = 4;

// Events: a fixed queue of small records { kind, a, b }.
export const EV_NONE = 0;
export const EV_MOVED = 1;     // a = the new tile x, b = the new tile y
export const EV_REFUSED = 2;   // a = the reason, b = the direction
export const EVENT_MAX = 16;

// The pawn is drawn 8 px right of and 16 px below its tile's corner (32 x 32 in the 48 px tile, feet at the bottom).
export const PAWN_DX = 8;
export const PAWN_DY = 16;
// Where it sorts among the props: 5 px below its tile's top.
export const PAWN_SORT = 5;

// The camera: it rests on anchors spread over its travel and moves on one when under 72 px of ground would show beyond the explorer's tile.
export const CAM_MARGIN = 72;

// A crown is cut away in a disc round the pawn: 22 px, where the 4 x 4 ordered-dither matrix reads under 8.
export const CUT_RADIUS = 22;
export const CUT_THRESHOLD = 8;
export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
