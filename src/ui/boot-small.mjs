// The reference's small type (a glyph pixel is a screen pixel, glyphs one pixel apart) for the detail lines of the boot and failure
// screens, which the baked 2x fonts cannot set. A line is a picture of blue, green, red, alpha bytes, as the platform makes LVGL images
// from; the picture is made once when its screen is shown. Pure: text and a colour in, numbers and bytes out.
import { BOOT_GLYPHS, BOOT_ALIAS } from './boot-glyphs.mjs';

export const SMALL_H = 9;     // the rows of a line: seven of capitals and two of descenders

function glyph_rows(ch) {
  const glyph = BOOT_GLYPHS[ch] !== undefined ? BOOT_GLYPHS[ch] : BOOT_GLYPHS[BOOT_ALIAS[ch]];
  return (glyph !== undefined ? glyph : BOOT_GLYPHS['?']).split('|');
}

// The width of the text in screen pixels: a glyph and a pixel a letter, less the last pixel.
export function small_w(text) {
  let width = 0;
  for (const ch of text) width += glyph_rows(ch)[0].length + 1;
  return Math.max(0, width - 1);
}

// The line as { w, h, bgra }: colour (0xRRGGBB) where a glyph pixel is lit, clear elsewhere.
export function small_picture(text, colour) {
  const width = Math.max(1, small_w(text));
  const bgra = new Uint8Array(width * SMALL_H * 4);
  const red = (colour >> 16) & 255;
  const green = (colour >> 8) & 255;
  const blue = colour & 255;
  let x = 0;
  for (const ch of text) {
    const rows = glyph_rows(ch);
    for (let y = 0; y < rows.length; y++) {
      for (let column = 0; column < rows[y].length; column++) {
        if (rows[y][column] !== '#') continue;
        const i = (y * width + x + column) * 4;
        bgra[i] = blue;
        bgra[i + 1] = green;
        bgra[i + 2] = red;
        bgra[i + 3] = 255;
      }
    }
    x += rows[0].length + 1;
  }
  return { w: width, h: SMALL_H, bgra };
}
