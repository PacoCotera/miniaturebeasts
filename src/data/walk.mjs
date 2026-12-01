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
export const PAWN_FRAMES = 9;
// The pawn's frames in baked/walk-art.json: stand and step (0, 1) of down, left, up; then the creep of down, left, up. The reference draws the creep after a tapped step (a held key is a walk, which it draws standing).
export const PAWN_FRAME_CREEP_DOWN = 6;
export const PAWN_FRAME_CREEP_LEFT = 7;
export const PAWN_FRAME_CREEP_UP = 8;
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

// ---- step 1c: the veil, the Call, one find ----

// Veil radii in whole numbers (the reference's CALL_R_PLACE 7 and WALK_R 4): a tile is lifted when its squared distance is within the limit. The reference tests (r + .5)^2 for a Call and (r + .3)^2 for a
// walk; for whole squared distances that is r * r + r and, for r = 4, 18 (floor of 18.49).
export const CALL_R = 7;
export const CALL_D2 = 56;
export const CALL_GAP_MIN_D2 = 57;    // the ring's smoothing gaps: tiles past the ring (d > r + .5) and up to d <= r + 3.5 (squared 110)
export const CALL_GAP_MAX_D2 = 110;
export const CALL_GAP_DEEP = 3;       // a gap tile lifts when seen land lies within 3 tiles straight behind it, outward
export const WALK_R = 4;
export const WALK_D2 = 18;
export const WALK_D2_HIGH = 39;            // raised land: WALK_R_HIGH 6, the limit (6 + .3) squared floored
export const EXPLORED_PERCENT = 60;   // a place is explored when this share of its walkable ground is seen
export const EDGE_M = 8;              // tiles round the place in the veil's soft mask (the reference's EDGE_M)

// The finds of step 1c. A find kind is a number; only the bush's fruit is in it. FEAT_MAX bounds the place's list.
export const FEAT_NONE = 0;
export const FEAT_BUSH = 1;
export const FEAT_MAX = 16;

// Actions the keys make (input/keys.mjs): the Call and the check button.
export const ACT_CALL = 5;
export const ACT_CONFIRM = 6;

// What the check button does with the tile in front, as the bottom line says it (rules/finds.mjs finds_action).
export const CHECK_NONE = 0;       // nothing: the label stays empty
export const CHECK_PICK = 1;       // a bush with fruit, hands free: "Pick up the fruit"
export const CHECK_VEILED = 2;     // something stands under the veil: "Veiled · Call to see", nothing is spent
export const CHECK_FULL = 3;       // fruit in the hand and a bush with fruit in front: "Hands full"

// More events and what each carries.
export const EV_CALLED = 3;        // a = tiles lifted, b = finds in sight to take
export const EV_TOOK = 4;          // a = the find kind, b = its place in the list

// The message box says one thing a press made, or nothing. A code and two numbers; the words are data/words.mjs's.
export const MSG_NONE = 0;
export const MSG_CALL_FRUIT = 1;      // a = the way code (WAY_*), b = 1 when the place is explored
export const MSG_CALL_NONE = 2;       // b = 1 when the place is explored: "Meadow · explored · nothing left to take"; unexplored says nothing
export const MSG_TOOK_FRUIT = 3;
export const MSG_BLOCK_WATER = 4;
export const MSG_BLOCK_TREE = 5;
export const MSG_BLOCK_STONE = 6;
export const MSG_BLOCK_ROCK = 7;
export const MSG_BLOCK_THING = 8;
export const MSG_BLOCK_VEILED = 9;

// The way to a find from where the explorer stands, as the reference's dirWord names it.
export const WAY_CLOSE = 0;
export const WAY_N = 1;
export const WAY_NE = 2;
export const WAY_E = 3;
export const WAY_SE = 4;
export const WAY_S = 5;
export const WAY_SW = 6;
export const WAY_W = 7;
export const WAY_NW = 8;

// The bush is drawn 25 x 18, centred in its tile and standing on the tile's foot; the fruit carried is 12 x 12, 10 px right of and 6 px above the pawn's picture. The faced tile's corner marks are amber,
// 8 px legs 2 px thick, palette number 40 (the reference's own amber); the veil's dots are the night colour, palette number 2.
export const BUSH_W = 25;
export const BUSH_H = 18;
export const FRUIT_W = 12;
export const FRUIT_H = 12;
export const FRUIT_DX = 10;
export const FRUIT_DY = -6;
export const BRACKET_LEG = 8;
export const BRACKET_THICK = 2;
export const COLOUR_AMBER = 40;
export const COLOUR_NIGHT = 2;
export const BUSH_SORT = 1;           // a bush sorts among the props 1 px below its tile's top

// Tile kinds the block words need (the reference's T, baked/walk.json), and grid.press values.
export const T_WATER = 5;
export const T_ROCK = 7;
export const T_TRUNK = 8;
export const T_DEEP = 13;
export const PRESS_STONE = 1;
export const PRESS_TREE = 2;
