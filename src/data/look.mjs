// The look view (the peek): its marks, which the reference lays 1:1 on a tile (lookMark, LOOK_SIZE): the explorer with his marker is 24 x 30 with its anchor at (12, 30), a take mark 26 x 26 with its anchor
// at (11, 25); the anchor stands on the tile's bottom centre. The wind mark of the bottom line is a 16 x 16 square at 6 px from the divider's content edge, the words 26 px from it. Plain numbers only.
export const LOOK_MARK_YOU = 0;
export const LOOK_MARK_POD = 1;
export const LOOK_MARK_FRUIT = 2;
export const LOOK_MARKS = 3;
export const LOOK_MARK_W = [24, 26, 26];
export const LOOK_MARK_H = [30, 26, 26];
export const LOOK_MARK_AX = [12, 11, 11];
export const LOOK_MARK_AY = [30, 25, 25];

// The dark's soft edge pieces the peek lays (the art desk's art/props/fog-edge-*): three strips of the look-around, each 24 deep and 72 long, and the map's corners, 26 px square.
export const FOG_RUNS = 3;
export const FOG_RUN_W = 24;
export const FOG_RUN_H = 72;
export const FOG_CORNER = 26;

export const WIND_MARK_SIZE = 16;
export const WIND_SECTION_PAD = 8;     // the bottom line's padding, either side of the wind section
export const WIND_MARK_DX = 6;         // the mark's left, from the section's content edge (its divider plus the padding and 1)
export const WIND_MARK_DY = 11;        // and its top, from the line's top
export const WIND_WORD_DX = 26;        // the words' left, from the section's content edge
export const WIND_MARK_BOX = 22;       // the mark's room: its left and the mark (the reference's 22 + the word's 4 gap)
export const WIND_WORD_GAP = 4;
