// The empty haunt card (her prints read at a haunt she has left), as picture 07: a dark card along the bottom of the view, its bottom edge
// `bottom` (page pixels) and the words on its right of the haunt's picture slot.
import { BAR_H, VIEW_H } from './walk.mjs';

export const HAUNT_BOX = { left: 8, width: 434, bottom: BAR_H + VIEW_H - 18 };
export const HAUNT_PAD = 12;          // from the box's edge to what it holds
export const HAUNT_TITLE_H = 28;      // the haunt's name, in the big type, and the gap below it
export const HAUNT_LINE_H = 17;       // one line of her print
export const HAUNT_LINES_MAX = 3;     // her print is cut to this many lines
// The haunt's picture has its slot at the box's left: the art desk's signed picture of the place (store/probeart.mjs), laid in it. A haunt
// of no kind has none, and the card draws no frame there.
export const HAUNT_PIC = { x: 12, y: 14, w: 52, h: 52 };
export const HAUNT_TEXT_X = 76;       // her print's column, after the picture's slot
export const HAUNT_PAW_GAP = 4;       // between the paw sign and the trail line's words
