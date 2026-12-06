// The reference's type (render/font.mjs of the pinned game), as the screens need it to lay words out: each glyph's width in glyph
// pixels, by code point, and the reference's own stand-ins for quotes and dashes. Written by tools/bake-font.mjs; the fonts it
// bakes (spike/src/ref_font*.c) hold the same glyphs.
export const TYPE_CODES = [
  32, 33, 34, 35, 37, 39, 40, 41, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 63, 65, 66, 67, 68, 69, 70, 71, 72,
  73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110,
  111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 183, 215, 8230, 8592, 8594, 8722, 9650, 9654, 9660, 9664, 10003
];
export const TYPE_WIDTHS = [
  3, 1, 3, 5, 5, 1, 2, 2, 3, 1, 3, 1, 3, 4, 3, 4, 4, 4, 4, 4, 4, 4, 4, 1, 1, 4, 5, 5, 5, 5, 5, 5, 5, 5, 3, 4, 5, 4, 5, 5, 5, 5, 5, 5, 5, 5,
  5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 3, 4, 4, 1, 3, 4, 2, 5, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 4, 4, 4, 1, 5, 5, 6, 6, 4, 7, 5, 7, 5, 7
];
export const TYPE_ALIAS = [
  [8217, 39],
  [8216, 39],
  [8220, 34],
  [8221, 34],
  [8211, 45],
  [8212, 45],
];
