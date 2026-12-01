// Bakes the reference's own bitmap type (its 5x7 capitals table, render/font.mjs) into LVGL fonts with lv_font_conv.
// usage: node tools/bake-font.mjs <the reference render/font.mjs> <work folder> <lv_font_conv> <out folder for the .c files> <widths file src/data/ref-type.mjs>
// Needs opentype.js and lv_font_conv@1.5.3 installed in one folder (npm install --prefix /tmp/lvfc-rl1 lv_font_conv@1.5.3 opentype.js).
// The table's pixels become square outlines, 2 x 2 units each (the reference draws the type at 2x), one unit a screen pixel; the font is then converted at 1 bit a pixel, size 20, no hinting, no kerning.
// Two fonts, as the reference has two settings of the same glyphs: ref_font (glyphs 1 glyph pixel apart, the message box and the cards) and ref_font_tight (1 screen pixel apart, the bottom line).
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

const [refFont, work, conv, out, widths_out] = process.argv.slice(2);
if (!widths_out) throw new Error("usage: bake-font.mjs <ref font.mjs> <work folder> <lv_font_conv> <out folder> <widths file>");
const need = createRequire(resolve(dirname(conv), '../../package.json'));
const opentype = need('opentype.js');
const { GLYPHS } = await import(pathToFileURL(resolve(refFont)).href);

let S = 2;             // screen pixels a glyph pixel (the reference draws its type at 2x, its headlines at 3x)
let ASC = 7 * S;       // the capitals' height; the descenders hang below
let DESC = 2 * S;
let EM = 20;

function glyph_path(rows) {
  const path = new opentype.Path();
  rows.forEach((row, r) => {
    const top = ASC - r * S;
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue;
      let e = x;
      while (e + 1 < row.length && row[e + 1] === '#') e++;
      const x0 = x * S, x1 = (e + 1) * S;
      path.moveTo(x0, top - S); path.lineTo(x0, top); path.lineTo(x1, top); path.lineTo(x1, top - S); path.close();
      x = e;
    }
  });
  return path;
}

function make_ttf(tight) {
  const glyphs = [new opentype.Glyph({ name: '.notdef', advanceWidth: 0, path: new opentype.Path() })];
  const codes = [];
  for (const ch of Object.keys(GLYPHS)) {
    const rows = GLYPHS[ch].split('|');
    const w = rows[0].length;
    const adv = tight ? w * S + 1 : (w + 1) * S;
    glyphs.push(new opentype.Glyph({ name: 'g' + ch.codePointAt(0).toString(16), unicode: ch.codePointAt(0), advanceWidth: adv, path: glyph_path(rows) }));
    codes.push(ch.codePointAt(0));
  }
  const font = new opentype.Font({ familyName: 'RefType', styleName: tight ? 'Tight' : 'Regular', unitsPerEm: EM, ascender: ASC, descender: -DESC, glyphs });
  return { buf: Buffer.from(font.toArrayBuffer()), codes };
}

// The glyphs' widths in glyph pixels, by code point, for the screens that lay out words: written to src/data/ref-type.mjs beside the fonts.
function widths_file() {
  const codes = Object.keys(GLYPHS).map((ch) => ch.codePointAt(0)).sort((a, b) => a - b);
  const width = (c) => GLYPHS[String.fromCodePoint(c)].split('|')[0].length;
  const alias = Object.entries(readAlias()).map(([from, to]) => `  [${from.codePointAt(0)}, ${to.codePointAt(0)}],`).join('\n');
  return `// The reference's type (render/font.mjs of the pinned game), as the screens need it to lay words out: each glyph's width in glyph pixels, by code point, and the reference's own stand-ins for quotes and dashes.
// Written by tools/bake-font.mjs; the fonts it bakes (spike/src/ref_font*.c) hold the same glyphs.
export const TYPE_CODES = [${codes.join(', ')}];
export const TYPE_WIDTHS = [${codes.map(width).join(', ')}];
export const TYPE_ALIAS = [
${alias}
];
`;
}

function readAlias() {
  const text = readFileSync(resolve(refFont), 'utf8');
  const m = text.match(/GLYPH_ALIAS = (\{[^}]*\})/);
  return Function('return ' + m[1])();
}

mkdirSync(work, { recursive: true });
writeFileSync(resolve(widths_out), widths_file());
mkdirSync(out, { recursive: true });
for (const [name, tight, scale] of [['ref_font', false, 2], ['ref_font_tight', true, 2], ['ref_font3', false, 3]]) {
  S = scale; ASC = 7 * S; DESC = 2 * S; EM = 10 * S;
  const { buf, codes } = make_ttf(tight);
  const ttf = resolve(work, name + '.ttf');
  writeFileSync(ttf, buf);
  const sym = codes.sort((a, b) => a - b).map(c => '0x' + c.toString(16)).join(',');
  const c_file = resolve(out, name + '.c');
  execFileSync(conv, ['--font', ttf, '--size', String(EM), '--bpp', '1', '--no-compress', '--no-kerning', '--autohint-off', '--no-prefilter', '--format', 'lvgl', '--lv-include', 'lvgl.h', '--lv-font-name', name, '--range', sym, '-o', c_file]);
  // the converter writes its command line, with absolute paths, into a comment: name the source instead
  const text = readFileSync(c_file, 'utf8').replace(/^ \* Opts: .*$/m, ' * Opts: lv_font_conv, the reference\'s glyph table (tools/bake-font.mjs), size 10 x the scale, 1 bpp');
  writeFileSync(c_file, text);
  console.log(name, buf.length, 'bytes of outline,', codes.length, 'glyphs');
}
