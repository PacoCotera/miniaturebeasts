// Constants of the walk: the screen contract, directions, the reasons a press is refused, the action and event codes, the fixed sizes of
// the records. Plain numbers only, so each line has a C twin (#define or enum).

// The screen: 450 x 600, a top bar of 32, the view of 532, the bottom line of 36; one tile is 48 px.
export const SCREEN_W = 450;
export const SCREEN_H = 600;
export const BAR_H = 32;
export const VIEW_W = 450;
export const VIEW_H = 532;
export const COVER_CLEAR = 255;   // the cover's see-through palette number (render/end.test.mjs shows nothing painted on the cover uses it)
export const LINE_H = 36;
export const TILE = 48;

// Fixed sizes: a place of the Companion is at most this many tiles; its picture has the apron of one tile round it (the page's tile 0, 0
// is the picture's tile 1, 1).
export const PLACE_MAX_W = 28;
export const PLACE_MAX_H = 32;
export const APRON = 1;
export const PROP_MAX = 512;
export const CROWN_MAX = 512;
export const PAWN_FRAMES = 9;
// The pawn's frames in baked/walk-art.json: stand and step (0, 1) of down, left, up; then the creep of down, left, up. The reference draws
// the creep after a tapped step (a held key is a walk, which it draws standing).
export const PAWN_FRAME_CREEP_DOWN = 6;
export const PAWN_FRAME_CREEP_LEFT = 7;
export const PAWN_FRAME_CREEP_UP = 8;
export const PAWN_SIZE = 32;
// The frames of a held key's walk, which the reference draws standing (a tapped step is the creep above): down, left, up.
export const PAWN_FRAME_STAND_DOWN = 0;
export const PAWN_FRAME_STAND_LEFT = 2;
export const PAWN_FRAME_STAND_UP = 4;

// A held arrow (the reference's REPEAT_DELAY and REPEAT_EVERY): the press steps at once, a step again after the delay, then one every
// interval while the arrow is down.
export const REPEAT_DELAY_MS = 230;
export const REPEAT_EVERY_MS = 150;

// The check button held while it is a rest (the owner's idea 232): the second rest comes after REST_DELAY_MS, then each gap of the list is
// shorter (quicker and quicker), the last one, about 12 rests a second, stays. Each repeat is the press he would have made.
export const REST_DELAY_MS = 400;
export const REST_GAPS_MS = [300, 220, 160, 120, 100, 83];

// The edge peek (the reference's PANPEEK_WAIT, PANPEEK_MS and PAN_MARGIN): an arrow held 300 ms against a refused step slides the view that
// way in 250 ms, holds while the arrow is down and eases back in 250 ms when it is let go. The pawn keeps 72 px of the view's far side.
// PAN_ONE is the fraction 1 of the slide, in 1024ths.
export const PAN_WAIT_MS = 300;
export const PAN_MS = 250;
export const PAN_MARGIN = 72;
export const PAN_ONE = 1024;

// A prop sorts against the pawn by its foot: the reference's page y of a prop is its baked sortY less the
// apron and 43 px (places/src/page.mjs propItems).
export const PROP_SORT_BIAS = 43;
export const PROP_FRONT = 3;   // a thing one may stand on sorts at most this many rows below its tile's top (CREATURE_SORT less one)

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
export const WHY_EDGE = 1;      // it is the place's edge: the pawn stays and the expedition's crossing takes it from here
export const WHY_LINE = 2;      // past a range line or into a closed opening
export const WHY_RIM = 3;       // across a drawn rim line
export const WHY_BLOCKED = 4;   // water, rock, a trunk, a prop: the tile does not take him

// Events: a fixed queue of small records { kind, a, b }.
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
// A disc over a wild one or the partner under a crown (render/cut-set.mjs): the core is clear over her whole 32 x 32 picture (drawn at
// PAWN_DX, PAWN_DY on her tile) and 2 px more, then two dithered steps outside it: 4 px at 12 of 16, 3 px at 5 of 16.
export const CLEAR_PAD = 2;
export const CLEAR_ROUND = 8;   // the core's corners are rounded off by this many px (its straight edges stay)
export const CLEAR_STEP1 = 4;
export const CLEAR_STEP2 = 7;
export const CLEAR_THRESHOLD1 = 12;
export const CLEAR_THRESHOLD2 = 5;

// ---- the veil, the Call, one find ----

// Veil radii in whole numbers (the reference's CALL_R_PLACE 7 and WALK_R 4): a tile is lifted when its squared distance is within the
// limit. The reference tests (r + .5)^2 for a Call and (r + .3)^2 for a walk; for whole squared distances that is r * r + r and, for r
// = 4, 18 (floor of 18.49).
export const CALL_R = 7;
export const CALL_D2 = 56;
export const CALL_GAP_DEEP = 3;       // a gap tile lifts when seen land lies within 3 tiles straight behind it, outward
export const WALK_D2 = 18;
export const TELL_D2 = 2;                  // a tell's round: her tile and the eight round it
export const WALK_D2_HIGH = 39;            // raised land: WALK_R_HIGH 6, the limit (6 + .3) squared floored
export const EXPLORED_PERCENT = 60;   // a place is explored when this share of its walkable ground is seen
export const EDGE_M = 8;              // tiles round the place in the veil's soft mask (the reference's EDGE_M)

// A find kind is a number (0 is none); only the bush's fruit is in it. FEAT_MAX bounds the place's list.
export const FEAT_BUSH = 1;
export const FEAT_MAX = 16;   // data/pieces.mjs PIECE_BAKED_MAX + PIECE_FRESH_MAX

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

// The bush is drawn 25 x 18, centred in its tile and standing on the tile's foot; the fruit carried is 12 x 12, 10 px right of and 6 px
// above the pawn's picture. The faced tile's corner marks are amber, 8 px legs 2 px thick, palette number 40 (the reference's own amber);
// the veil's dots are the night colour, palette number 2.
export const BUSH_W = 25;
export const BUSH_H = 18;
export const FRUIT_W = 12;
export const FRUIT_H = 12;
export const FRUIT_DX = 10;
export const FRUIT_DY = -6;
// a fruit lying on the ground is drawn 10 px right of and 14 px below its tile's corner (the reference's SX(x) + 10, SY(y) + 14), sorted
// 3 px below the tile's top
export const FRUIT_GROUND_DX = 10;
export const FRUIT_GROUND_DY = 14;
export const FRUIT_GROUND_SORT = 3;
export const BRACKET_LEG = 8;
export const BRACKET_THICK = 2;
export const COLOUR_AMBER = 40;
export const COLOUR_NIGHT = 2;
export const COLOUR_CREAM = 43;      // the map's pale (realm 'cream'): the reach's line in the field
export const REACH_DASH_ON = 12;      // the reach's dashed line in the field: a dash and a gap, in pixels (the map's is 6 and 6)
export const REACH_DASH_OFF = 12;
export const REACH_LINE = 2;          // and how thick it is
export const COLOUR_WATER = 22;       // core 22 (3084d8): the ripple along a side the walk is refused for water
export const COLOUR_CREST = 24;       // core 24 (a9e6ff): its crest
export const RIPPLE_BLOCK = 3;        // the ripple's wave: blocks 3 px along, rising 0, 1, 2, 1 px (so its period is 12 px), 2 px thick
export const RIPPLE_RISE = [0, 1, 2, 1];
export const RIPPLE_PEAK = 2;         // the highest rise: the one-pixel crest sits on it
export const RIPPLE_THICK = 2;
export const RIPPLE_IN = 6;           // the first row starts 6 px inside the place's edge (the reach's line keeps the edge itself)
export const RIPPLE_GAP = 7;          // the second row 7 px further in, in the same phase: the two rows run parallel and never touch
export const BUSH_SORT = 1;           // a bush sorts among the props 1 px below its tile's top

// Tile kinds the block words need (the reference's T, the walk table of baked/pack/tiles.pack), and grid.press values.
export const T_TALL = 1;
export const T_SAND = 4;
export const T_WATER = 5;
export const T_REEDS = 6;
export const T_ROCK = 7;
export const T_TRUNK = 8;
export const T_CLIFF = 9;
export const T_CWALL = 11;
export const T_DEEP = 13;
export const T_FACE = 15;
export const T_LIP = 16;
// a wade, loose scree and an earth bank block until a partner crosses them; each has its own check word
// ("Needs a Tuliko", "Needs a digger").
export const T_WADE = 19;
export const T_SCREE = 20;
export const T_BANK = 21;
export const PRESS_STONE = 1;
export const PRESS_TREE = 2;

// The peek (the reference's PEEK_MS and wholeScale): Call held this long shows the whole place on one screen for as long as it is
// held; a place wider than 18 or taller than 22 tiles (the baked place, apron included) is drawn 8 px a tile, else 12. Its marks
// are the reference's own pictures (data/look.mjs).
export const PEEK_MS = 400;
export const PEEK_TILE_BIG = 8;
export const PEEK_TILE_SMALL = 12;
export const PEEK_BIG_W = 18;
export const PEEK_BIG_H = 22;
// the reference's PLACE_NAME_MS: the place's name fills the message line this long, then the line is clear again
export const PLACE_NAME_MS = 2000;
// the line for a land he walks into the first time is a sentence: it stands long enough to read (editor 12-22)
export const LAND_NAME_MS = 4000;

// The entries of the walk art's pack (baked/pack/walk.pack, docs/art-format.md): the 256 colours as 0xRRGGBB, the nine pawn frames, the
// bush four ways (full, bare, full mirrored, bare mirrored), which bush ids stand mirrored, the fruit carried.
export const WALK_ENTRY_PALETTE = 0;
export const WALK_ENTRY_PAWN = 1;          // PAWN_FRAMES pictures from here
export const WALK_ENTRY_BUSH = 10;         // four pictures from here: full, bare, full mirrored, bare mirrored
export const WALK_ENTRY_BUSH_MIRROR = 14;
export const WALK_ENTRY_FRUIT = 15;
export const WALK_ENTRIES = 16;
