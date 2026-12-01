// Bakes the wild Loika's pictures from the reference's own signed tokens (the art desk's: data/tokens.mjs SPECIES_ART[0] idle, STEP_ART[0] both step frames), put on the 256-colour palette
// of baked/walk-art.json as they are: a colour the palette holds exactly keeps its number, none is added and nothing is redrawn. A colour with no exact number takes the nearest and is counted.
//   node tools/bake-creature-art.mjs --ref <reference tree> [--out baked]          write baked/creature-art.json
//   node tools/bake-creature-art.mjs --ref <reference tree> [--out baked] --check bake again and compare with the file
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { free_slots } from '../parity/palette-free.mjs';

const FORMAT = 1;
const a = { ref: '', out: 'baked', check: false };
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--check') a.check = true;
  else if (process.argv[i] === '--ref') a.ref = process.argv[++i];
  else if (process.argv[i] === '--out') a.out = process.argv[++i];
  else throw new Error('unknown argument ' + process.argv[i]);
}
if (!a.ref) throw new Error('--ref <reference tree> is needed');

const harness = await import(pathToFileURL(join(a.ref, 'prototypes/exploration/tests/page-harness.mjs')).href);
const page = harness.makePage({ console: 'silent' });
page.run('newWorld(1);');
const walk = JSON.parse(readFileSync(join(a.out, 'walk-art.json'), 'utf8'));
const palette = walk.palette;
const rgbOf = (i) => [(palette[i] >> 16) & 255, (palette[i] >> 8) & 255, palette[i] & 255];
const exact = new Map();
palette.forEach((c, i) => { if (i && c && !exact.has(c)) exact.set(c, i); });
const nearest = (r, g, b) => {
  let best = 1;
  let bd = Infinity;
  for (let i = 1; i < 256; i++) {
    if (!palette[i]) continue;
    const c = rgbOf(i);
    const d = 3 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 2 * (c[2] - b) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
};
let off_palette = 0;
const POSES = [['idle', 0], ['step', 0], ['step', 1]];
const tokens = POSES.map(([pose, fr]) => {
  const t = JSON.parse(page.run(`JSON.stringify((() => { const t = creatureArt(0, '${pose}', ${fr}, 1, false, false); return { w: t.w, h: t.h, rgb: Array.from(t.p).map((i) => (i >= 0 ? RGB[i] : null)) }; })())`));
  if (t.w !== 32 || t.h !== 32) throw new Error('the Loika token is not 32 x 32');
  return t.rgb;
});
// The colours of the tokens the palette lacks go to palette numbers nothing can draw and the pawn has not taken (still the tile set's own colour there), so the Loika is the signed file's exactly.
// They are written with the picture and put on the palette when it loads: { index, colour }.
const set_palette = JSON.parse(readFileSync(join(a.out, 'tiles', 'ninja-test.json'), 'utf8')).palette;
const open_slots = free_slots().filter((i) => i >= 48 && palette[i] === set_palette[i - 48]).reverse();
const missing = new Set();
for (const rgb of tokens) for (const c of rgb) if (c && !exact.has((c[0] << 16) | (c[1] << 8) | c[2])) missing.add((c[0] << 16) | (c[1] << 8) | c[2]);
if (missing.size > open_slots.length) throw new Error('the Loika has ' + missing.size + ' colours the palette lacks and only ' + open_slots.length + ' numbers are free');
const extra = [...missing].sort((x, y) => y - x).map((colour, n) => ({ index: open_slots[n], colour }));
extra.forEach((e) => exact.set(e.colour, e.index));
const frames = tokens.map((rgb) => rgb.map((c) => {
  if (!c) return 0;
  const k = (c[0] << 16) | (c[1] << 8) | c[2];
  if (exact.has(k)) return exact.get(k);
  off_palette += 1;
  return nearest(c[0], c[1], c[2]);
}));
const text = '{\n"format":' + FORMAT + ',\n"reference":"f901589",\n"about":"the wild Loika: 32 x 32 pictures of palette numbers of walk-art.json (0 is clear): idle, then the two step frames; the art desk\'s signed tokens, tokenOf(0, pose), put on the palette as they are",\n'
  + '"palette_extra":' + JSON.stringify(extra) + ',\n'
  + '"loika":{"w":32,"h":32,"frames":[\n' + frames.map((f) => JSON.stringify(f)).join(',\n') + '\n]}\n}\n';
const file = join(a.out, 'creature-art.json');
if (a.check) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? 'creature-art.json is what the reference gives' : 'creature-art.json DIFFERS from the reference');
  process.exit(same ? 0 : 1);
}
writeFileSync(file, text);
console.log(JSON.stringify({ out: file, frames: frames.length, pixels_nearest_colour: off_palette }));
