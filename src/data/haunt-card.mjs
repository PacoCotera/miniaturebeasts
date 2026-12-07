// The empty haunt card (her prints read at a haunt she has left): where the box stands, in page pixels, and how much it holds.
import { BAR_H } from './walk.mjs';

export const HAUNT_BOX = { x: 35, y: BAR_H + 90, w: 380 };
export const HAUNT_PAD = 14;          // from the box's edge to what it holds
export const HAUNT_TITLE_H = 30;      // the haunt's name, in the big type, and the gap below it
export const HAUNT_LINE_H = 16;       // one line of her print
export const HAUNT_LINES_MAX = 4;     // her print is cut to this many lines
// The haunt's picture has its slot at the box's left, empty until the art desk signs a piece that fits (no picture is drawn by code).
export const HAUNT_PIC = { x: 14, y: 44, w: 72, h: 72 };
export const HAUNT_TEXT_X = 100;      // her print's column, after the picture's slot
