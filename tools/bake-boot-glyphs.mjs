// Copies the reference's glyph table (render/font.mjs) into src/ui/boot-glyphs.mjs, for the small type (one glyph pixel a screen pixel)
// the boot and failure screens' detail lines are set in: the baked
// LVGL fonts hold the 2x settings only. The table is copied by this script, never typed.
//   node tools/bake-boot-glyphs.mjs <the reference's src/render/font.mjs> <out file>
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const [from, out] = process.argv.slice(2);
if (!from || !out) throw new Error('usage: bake-boot-glyphs.mjs <reference font.mjs> <out file>');
const ref = await import(pathToFileURL(resolve(from)).href);
let text = '// The reference\'s glyph table (render/font.mjs of the pinned game), copied by tools/bake-boot-glyphs.mjs: '
  + 'each glyph as its rows, # a lit glyph pixel, rows apart by |.\n';
text += '// The small type of the boot and failure screens is drawn from it (ui/boot-small.mjs).\n';
text += 'export const BOOT_GLYPHS = new Map([\n';
for (const ch of Object.keys(ref.GLYPHS)) text += '  [' + JSON.stringify(ch) + ', ' + JSON.stringify(ref.GLYPHS[ch]) + '],\n';
text += ']);\n';
text += 'export const BOOT_ALIAS = ' + JSON.stringify(ref.GLYPH_ALIAS) + ';\n';
writeFileSync(out, text);
console.log('wrote ' + out + ' (' + Object.keys(ref.GLYPHS).length + ' glyphs)');
