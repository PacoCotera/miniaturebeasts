// The reference's small type (a glyph pixel is a screen pixel, glyphs one pixel apart) for the detail lines of the boot and failure screens, which the baked 2x fonts cannot set. A line is a picture of
// blue, green, red, alpha bytes, as the platform makes LVGL images from; the picture is made once when its screen is shown.
// Pure: text and a colour in, numbers and bytes out.
import { BOOT_GLYPHS, BOOT_ALIAS } from './boot-glyphs.mjs';

export const SMALL_H = 9;     // the rows of a line: seven of capitals and two of descenders

function glyph_rows(ch) {
  const g = BOOT_GLYPHS[ch] !== undefined ? BOOT_GLYPHS[ch] : BOOT_GLYPHS[BOOT_ALIAS[ch]];
  return (g !== undefined ? g : BOOT_GLYPHS['?']).split('|');
}

// The width of the text in screen pixels: a glyph and a pixel a letter, less the last pixel.
export function small_w(text) {
  let w = 0;
  for (const ch of text) w += glyph_rows(ch)[0].length + 1;
  return Math.max(0, w - 1);
}

// The line as { w, h, bgra }: colour (0xRRGGBB) where a glyph pixel is lit, clear elsewhere.
export function small_picture(text, colour) {
  const w = Math.max(1, small_w(text));
  const bgra = new Uint8Array(w * SMALL_H * 4);
  const r = (colour >> 16) & 255;
  const g = (colour >> 8) & 255;
  const b = colour & 255;
  let x = 0;
  for (const ch of text) {
    const rows = glyph_rows(ch);
    for (let y = 0; y < rows.length; y++) {
      for (let c = 0; c < rows[y].length; c++) {
        if (rows[y][c] !== '#') continue;
        const i = (y * w + x + c) * 4;
        bgra[i] = b;
        bgra[i + 1] = g;
        bgra[i + 2] = r;
        bgra[i + 3] = 255;
      }
    }
    x += rows[0].length + 1;
  }
  return { w, h: SMALL_H, bgra };
}
