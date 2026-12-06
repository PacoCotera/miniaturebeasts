// Checks the rewrite's type against the reference's (rewrite-words-checks-1): src/data/ref-type.mjs holds the reference's glyph codes,
// their widths and its stand-ins for quotes and dashes (render/font.mjs GLYPHS, GLYPH_ALIAS), and each baked font of spike/src/ has, for
// the glyphs in code order, the advance the reference's measure gives (textW: a glyph's width plus one glyph pixel; textWT: its width in
// screen pixels plus one) at the font's scale. Advances are in 1/16 pixel (lv_font_conv).
// usage: REF_TREE=<unpacked reference> node parity/check-type.mjs      exit code 1 on a difference
import { readFileSync } from 'node:fs';
import { TYPE_ALIAS, TYPE_CODES, TYPE_WIDTHS } from '../src/data/ref-type.mjs';
import { compare } from './words-ref.mjs';

const check = compare();
const { GLYPHS, GLYPH_ALIAS } = await check.load('src/render/font.mjs');
const SUBPIXEL = 16;

// The fonts: the file, and the screen pixels a glyph of `w` glyph pixels advances (the glyph pixel is 2 or 3 screen pixels).
const FONTS = [
  { file: 'spike/src/ref_font.c', advance: (w) => (w + 1) * 2 },
  { file: 'spike/src/ref_font_tight.c', advance: (w) => w * 2 + 1 },
  { file: 'spike/src/ref_font3.c', advance: (w) => (w + 1) * 3 },
];

const codes = Object.keys(GLYPHS).map((glyph) => glyph.codePointAt(0)).sort((a, b) => a - b);
check.same('codes', codes, TYPE_CODES);
check.same('widths', codes.map((code) => GLYPHS[String.fromCodePoint(code)].split('|')[0].length), TYPE_WIDTHS);
check.same('stand-ins', Object.entries(GLYPH_ALIAS).map(([from, to]) => [from.codePointAt(0), to.codePointAt(0)]), TYPE_ALIAS);

for (const font of FONTS) {
  const source = readFileSync(new URL('../' + font.file, import.meta.url), 'utf8');
  const advances = [...source.matchAll(/\.adv_w = (\d+)/g)].map((one) => Number(one[1])).slice(1);   // the first row is the reserved glyph 0
  check.same(font.file + ': advances', TYPE_WIDTHS.map((w) => font.advance(w) * SUBPIXEL), advances);
}

check.finish('the type is the reference\'s');
