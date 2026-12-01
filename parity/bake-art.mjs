// Bakes what the walk draws that the tile set does not hold, from the reference page: the full 256-colour palette (the page's core colours 1..47 and the tile set's own from 48,
// which the set's sprites use both of) and the explorer's six frames, the art desk's signed files, each colour put on that palette.
// usage: node parity/bake-art.mjs <seed> <out.json>      (the palette is the page's, so it needs a page; the seed only makes one)
import { writeFileSync } from 'node:fs';
import { plain_page, PROP_ART } from './ref-plain.mjs';

const out = process.argv[3] || 'baked/walk-art.json';
const page = plain_page(Number(process.argv[2] || 1), 29);
const RGB = page.run('RGB');
const ts = page.ctx.__places.ts;

// The page's own rule (places/src/page.mjs BakedView): core colours 0..47 from the page, the set's from 48.
const packed = (c) => (c ? (c[0] << 16) | (c[1] << 8) | c[2] : 0);
const palette = Array.from({ length: 256 }, (_, i) => (i < 48 ? packed(RGB[i]) : i - 48 < ts.palette.length ? ts.palette[i - 48] : 0));
const rgbOf = (i) => [(palette[i] >> 16) & 255, (palette[i] >> 8) & 255, palette[i] & 255];

const exact = new Map(); palette.forEach((c, i) => { if (i && !exact.has(c)) exact.set(c, i); });
const nearest = (r, g, b) => {
  let best = 1, bd = Infinity;
  for (let i = 1; i < 256; i++) { if (!palette[i]) continue; const c = rgbOf(i), d = 3 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 2 * (c[2] - b) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
};
let off_palette = 0;
// One of the page's pictures (art/props/<name>.png, w x h) as palette numbers; a pixel with no exact colour on the palette takes the nearest.
function piece(name, w, h) {
  const a = PROP_ART[name], idx = [];
  if (a.width !== w || a.height !== h) throw new Error(name + ' is not ' + w + ' x ' + h);
  for (let i = 0; i < w * h; i++) {
    if (a.data[i * 4 + 3] < 128) { idx.push(0); continue; }
    const r = a.data[i * 4], g = a.data[i * 4 + 1], b = a.data[i * 4 + 2], k = (r << 16) | (g << 8) | b;
    if (exact.has(k)) idx.push(exact.get(k)); else { idx.push(nearest(r, g, b)); off_palette++; }
  }
  return idx;
}
const frames = ['down-0', 'down-1', 'left-0', 'left-1', 'up-0', 'up-1'].map((n) => piece('pawn-' + n, 32, 32));
// the bush, plain and mirrored, full and bare; which bush ids stand mirrored is the page's own hash of the id (bushArt)
const bush = { w: 25, h: 18, full: piece('bush-full', 25, 18), bare: piece('bush-bare', 25, 18), full_m: piece('bush-full-m', 25, 18), bare_m: piece('bush-bare-m', 25, 18) };
const mirror = Array.from({ length: 10 }, (_, n) => page.run(`hash('bush', 'b${n}') % 2`));
const fruit = { w: 12, h: 12, pixels: piece('prop-fruit', 12, 12) };
const text = '{\n"format":1,\n"reference":"f901589",\n"about":"palette: 256 colours as 0xRRGGBB (index 0 unused: nothing); pawn: six 32 x 32 frames of palette numbers, down, left and up each standing and stepping; right is left turned round; bush: 25 x 18, full and bare, plain and mirrored (bush_mirror[n] is 1 where the bush of id b<n> stands mirrored); fruit: the 12 x 12 fruit carried over the pawn",\n'
  + '"palette":' + JSON.stringify(palette) + ',\n"pawn":{"w":32,"h":32,"frames":[\n' + frames.map((f) => JSON.stringify(f)).join(',\n') + '\n]},\n'
  + '"bush":' + JSON.stringify(bush) + ',\n"bush_mirror":' + JSON.stringify(mirror) + ',\n"fruit":' + JSON.stringify(fruit) + '\n}\n';
writeFileSync(out, text);
console.log(JSON.stringify({ out, colours: palette.filter(Boolean).length, pixels_nearest_colour: off_palette, bush_mirror: mirror }));
