// The reference's type as the screens lay it out: widths of words in screen pixels, words cut to a room, and the stand-ins for glyphs the
// type has not (the reference's own: quotes and dashes, else "?"). The glyphs are the baked fonts' (spike/src/ref_font.c,
// ref_font_tight.c); a glyph pixel is TYPE_SCALE screen pixels, glyphs sit one glyph pixel apart, or one screen pixel in the tight setting.
// Pure: strings and numbers in, strings and numbers out.
import { TYPE_CODES, TYPE_WIDTHS, TYPE_ALIAS } from '../data/ref-type.mjs';

const TYPE_SCALE = 2;
export const TYPE_H = 18;        // the font's line: seven rows of capitals and two of descenders, 9 glyph pixels
export const MSG_ROOM = 400;      // a line of the message box: its room in screen pixels

function code_index(code) {
  for (let i = 0; i < TYPE_CODES.length; i++) if (TYPE_CODES[i] === code) return i;
  return -1;
}

// The code the type shows for a character: its own, its stand-in, or "?". A new line ("\n") stays: type_wrap breaks the lines there.
function code_shown(code) {
  if (code === 10) return 10;
  if (code_index(code) >= 0) return code;
  for (let i = 0; i < TYPE_ALIAS.length; i++) if (TYPE_ALIAS[i][0] === code) return TYPE_ALIAS[i][1];
  return 63;
}

// The text as the type will show it: every character one of the baked glyphs.
export function type_clean(text) {
  let out = '';
  for (const ch of text) out += String.fromCodePoint(code_shown(ch.codePointAt(0)));
  return out;
}

// The width in screen pixels of text (already clean): (glyph + 1) glyph pixels a letter less the last gap, or in the tight setting the
// glyph and 1 screen pixel a letter less the last.
export function type_w(text, tight, scale) {
  const glyph_scale = scale === 3 ? 3 : TYPE_SCALE;
  let width = 0;
  let count = 0;
  for (const ch of text) {
    const gw = TYPE_WIDTHS[code_index(ch.codePointAt(0))];
    width += tight ? gw * glyph_scale + 1 : (gw + 1) * glyph_scale;
    count += 1;
  }
  if (count === 0) return 0;
  return tight ? width - 1 : width - glyph_scale;
}

// The text cut to the room: itself, or its first letters and an ellipsis.
export function type_clip(text, room, scale) {
  if (type_w(text, false, scale) <= room) return text;
  let clipped = text;
  while (clipped.length > 1 && type_w(clipped + "…", false, scale) > room) clipped = clipped.slice(0, -1);
  return clipped + '…';
}

// The text broken at new lines, then at spaces, into lines no wider than room, at most `max` of them (the rest is dropped); a word
// wider than the room stands alone.
export function type_wrap(text, room, max) {
  const lines = [];
  for (const part of text.split('\n')) {
    let cur = '';
    for (const word of part.split(' ')) {
      const joined = cur.length > 0 ? cur + ' ' + word : word;
      if (cur.length === 0 || type_w(joined, false) <= room) cur = joined;
      else { lines.push(cur); cur = word; }
    }
    if (cur.length > 0) lines.push(cur);
  }
  return lines.slice(0, max);
}
