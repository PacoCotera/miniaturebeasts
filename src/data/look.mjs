// The look view (the peek): its marks, which the reference lays 1:1 on a tile (lookMark, LOOK_SIZE): the explorer with his marker is 24 x
// 30 with its anchor at (12, 30), a take mark 26 x 26 with its anchor at (11, 25); the anchor stands on the tile's bottom centre. The wind
// mark of the bottom line is a 16 x 16 square at 6 px from the divider's content edge, the words 26 px from it. Plain numbers only.
export const LOOK_MARK_YOU = 0;
export const LOOK_MARK_POD = 1;
export const LOOK_MARK_FRUIT = 2;
export const LOOK_MARK_CHARGE = 3;     // a charged stone
export const LOOK_MARK_WARM = 4;       // a warm stone
export const LOOK_MARK_DEW = 5;        // a full dew cup
export const LOOK_MARK_TUFT = 6;       // a tuft lying on the ground
export const LOOK_MARKS = 7;
// an unread strike mark: not one of the look art's marks, the peek lays the walk's own unread mark picture (art/props) on its tile's middle
export const LOOK_MARK_STRIKE = 7;
export const LOOK_MARK_W = [24, 26, 26, 26, 26, 26, 26];
export const LOOK_MARK_H = [30, 26, 26, 26, 26, 26, 26];
export const LOOK_MARK_AX = [12, 11, 11, 11, 11, 11, 11];
export const LOOK_MARK_AY = [30, 25, 25, 25, 25, 25, 25];

// The look art's pack (baked/pack/look.pack): the LOOK_MARKS marks (entry LOOK_MARK_*), the four wind marks (picture at
// LOOK_ENTRY_WIND + 2 * d, its colours after it).
export const LOOK_ENTRY_WIND = 7;
export const LOOK_ENTRIES = 15;

export const WIND_MARK_SIZE = 16;
export const WIND_SECTION_PAD = 8;     // the bottom line's padding, either side of the wind section
export const WIND_MARK_DX = 6;         // the mark's left, from the section's content edge (its divider plus the padding and 1)
export const WIND_MARK_DY = 11;        // and its top, from the line's top
export const WIND_WORD_DX = 26;        // the words' left, from the section's content edge
export const WIND_MARK_BOX = 22;       // the mark's room: its left and the mark (the reference's 22 + the word's 4 gap)
export const WIND_WORD_GAP = 4;

// The bottom line's conditions section (the reference's drawWx and lineCtx): bolts a step apart, each way arrow a gap after them, the fog's
// mark with its arrow, then the wind. Pixels of the section from its content edge.
export const COND_BOLT_STEP = 13;      // one bolt's room
export const COND_ARROW_STEP = 20;     // the band's arrow and the gap after it, where the bolts' part ends
export const COND_ARROW_GAP = 8;       // the gap after an arrow and between the parts
export const COND_BOLT_DY = 1;         // the bolts' top under the section's top (10 under the line's top)
export const COND_FOG_DY = 3;          // the fog mark's top
export const COND_FOG_ARROW_DX = 14;   // the fog arrow's left from the fog mark's left
export const COND_BLINK_MS = 400;      // the peak's bolts turn cream every other 400 ms

// The stone family's pieces in a place (the reference's draw, index.html :5705-5742): where each lies against its tile's corner, and how it
// moves. The stone, cup and tuft are sorted on their tile's row plus the sort; a strike mark is a ground decal, drawn before the sprites.
// The pictures' own offsets (a stone's foot on the tile's foot row) come with them (the pieces pack's rows, assets/pieces/manifest.json).
// the page lays a 32 px sprite in its 48 px tile bottom-aligned and centred (sprOff): 8 right and 16 down of the tile's corner; the
// pieces below are measured from there
export const PIECE_BOX_DX = 8;
export const PIECE_BOX_DY = 16;
export const PIECE_BOX_SIDE = 32;        // the side of that 32 px box: a print is centred in it
export const PIECE_STONE_SORT = 1;       // a stone and a cup stand on their tile's row + 1 among the props
export const PIECE_TUFT_SORT = 2;         // a tuft on its tile's row + 2
export const PIECE_TUFT_DX = 9;           // a tuft 9 px right of and 16 px below its tile's corner
export const PIECE_TUFT_DY = 16;
export const PIECE_SHADOW_DY = 3;         // a stone's ground shadow 3 rows below the file's own foot
export const PIECE_MARK_SHARD_DY = 6;     // the glass shard 6 rows below the middle of its tile
export const PIECE_CHARGED_MS = 300;      // a charged stone's frame time
export const PIECE_BLINK_PER_5S = 6;      // a warm stone blinks 1.2 times a second: a frame every 5000 / 6 ms
export const PIECE_MARK_MS = 500;         // an unread strike mark's frame time, each shifted by its own place
export const PIECE_MARK_FLIP_TAG = 9;     // the hashes of a mark's place: the mirror, and the frame's shift
export const PIECE_MARK_SHIFT_TAG = 3;
export const PIECE_MARK_SHIFT_MOD = 1000;

// The take marks the field lays over what can be taken (the reference's draw of the take marks, :5797-5812). A charged stone keeps its bolt
// (12 x 16, its foot 8 px above the tile's top, its middle on the tile's), blinking yellow and cream every 500 ms; a find's glint is
// centred on the tile 4 px above its middle, bright for 400 ms of every 1600 ms (each shifted by a hash of its tile) and between those
// pulses the same picture at 40 per cent.
export const TAKE_BOLT = 1;              // the bolt over a charged stone (a bit: a stone carries a bolt and a glint together)
export const TAKE_GLINT = 2;             // the glint of a takeable stone or cup, once the place is explored
export const TAKE_GLINT_MARK = 4;        // the glint on an unread strike mark, whether or not the place is explored
export const TAKE_BOLT_DX = 6;           // the bolt's left edge is 6 px left of its tile's middle
export const TAKE_BOLT_DY = 8;           // and its top 8 px above the tile's top
export const TAKE_BOLT_BLINK_MS = 500;
export const TAKE_GLINT_DY = 4;
export const TAKE_GLINT_PERIOD_MS = 1600;
export const TAKE_GLINT_BRIGHT_MS = 400;
export const TAKE_GLINT_DIM_PERCENT = 40;
export const TAKE_GLINT_MARK_TAG = 5;     // the hashes of a glint's shift: a mark's, and a stone's or a cup's
export const TAKE_GLINT_FIND_TAG = 7;
export const TAKE_GLINT_COLOURS = 24;     // the most colours the dim glint mixes: the file has 17

// The wild one's name tag (the reference's TAG, src/render/cues.mjs): a panel TAG_H high under her feet, joined to her by a pointer TAG_PTR
// long; it keeps TAG_MARGIN clear of what it may not cover, slides
// down in steps of TAG_SLIDE, and stays inside the screen rectangle TAG_VIEW_*.
export const TAG_H = 20;
export const TAG_PTR = 5;
export const TAG_MARGIN = 4;
export const TAG_SLIDE = 4;
export const TAG_VIEW_X0 = 6;
export const TAG_VIEW_Y0 = 38;
export const TAG_VIEW_X1 = 444;
export const TAG_VIEW_Y1 = 558;

// The 30 places to try under her, nearest first: a slide down of 0 to 5 TAG_SLIDEs with 0, +1, -1, +2, -2 slides aside, sorted by
// the slide down plus the slide aside, the first of equals first (the reference sorts its list of tries so). Two rows, the slide
// down and the slide aside, in pixels.
export const TAG_TRY_N = 30;
export const TAG_TRY_DY = Int8Array.from([
  0, 0, 0, 4, 0, 0, 4, 4, 8, 4, 4, 8, 8, 12, 8, 8, 12, 12, 16, 12, 12, 16, 16, 20, 16, 16, 20, 20, 20, 20,
]);
export const TAG_TRY_DX = Int8Array.from([
  0, 4, -4, 0, 8, -8, 4, -4, 0, 8, -8, 4, -4, 0, 8, -8, 4, -4, 0, 8, -8, 4, -4, 0, 8, -8, 4, -4, 8, -8,
]);
// Where her feet are in each of the ten frames of her row (idle 4, flutter 6), facing right: the left edge of her 12 px shadow, so the
// shadow lies centred under her feet (measured on the signed frames: idle feet at x 12 to 24, flutter at 14 to 26). Facing left: mirrored.
// The Wickle's grass clump (signed, art 12-22): 24 x 12, its foot on row 31 of her 32 px picture, its left column on column 3 of it facing
// right; mirrored with her, so on column 5 facing left.
export const WICKLE_CLUMP_W = 24;
export const WICKLE_CLUMP_H = 12;
export const WICKLE_CLUMP_X = 3;
export const WICKLE_CLUMP_FOOT = 31;
// The clump's green is drawn in the day-lit number of the meadow's grass (133); the ground it stands on holds that grass as 125, which the
// clock's table lights to 133 and the storm's to its dim green. The clump takes the ground's own number, so it takes the ground's light.
export const WICKLE_CLUMP_GREEN = 133;
export const WICKLE_CLUMP_GROUND = 125;
export const CREATURE_PEPLOS_SHADOW_X = [12, 12, 12, 12, 14, 14, 14, 14, 14, 14];
