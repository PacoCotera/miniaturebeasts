// Step 12 part 4: the pictures of the weather's look, taken from the reference page's own drawing on a canvas that keeps palette numbers (the pattern of parity/bake-probe-icons.mjs):
// the rain streak (the page's art('rain') as its place view builds it), the bolt in its two colours (ICON.bolt), the fog's mark (ditherArt 12 x 12, level 8) and the six puffs' shapes (puffSize and
// puffShare: the share of each pixel in sixteenths; the dots on the screen's Bayer grid are laid out by the renderer as the page's puffArt lays them). Palette numbers are the page's 48 core colours (0 where
// nothing is drawn), the format of baked/probe-icons.json. The band's arrow is the page's text glyph (the font's), not a picture: it is not here.
// usage: REF_TREE=<tree> node parity/bake-weather-art.mjs [out.json]
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makePage, REF_TREE } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/weather-art.json';
const q = makePage({ console: 'silent', canvas: true });
q.run('newWorld(1);');

function pixels_of(expr) {
  const w = q.run(`${expr}.width`);
  const h = q.run(`${expr}.height`);
  const px = q.run(`Array.from(${expr}.px())`);
  const pixels = [];
  for (let i = 0; i < w * h; i++) pixels.push(px[i] >= 1 && px[i] < 48 ? px[i] : 0);
  return { w, h, dx: 0, dy: 0, pixels };
}

// The rain streak is built inline where the page draws the place's weather: take that expression from the page's own source.
const page = readFileSync(join(REF_TREE, 'prototypes/exploration/index.html'), 'utf8');
const m = /art\('rain', \(\) => \{ (const pb = new PB\(4, 11\);.*?return pb;) \}\)\.canvas\(\)/.exec(page);
if (!m) throw new Error('the page no longer builds its rain streak where it was');
q.run(`globalThis.__rain = (() => { ${m[1]} })().canvas();`);
const rain = pixels_of('__rain');

const bolt_yellow = pixels_of('ICON.bolt("yellow").canvas()');
const bolt_cream = pixels_of('ICON.bolt("cream").canvas()');
const fog_mark = pixels_of('ditherArt(12, 12, "fog", 8).canvas()');

const puffs = [];
for (let i = 0; i < 6; i++) {
  const size = q.run(`puffSize(${i})`);
  const share = q.run(`(() => { const s = puffSize(${i}), a = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) a.push(puffShare(${i}, x, y)); return a; })()`);
  puffs.push({ w: size.w, h: size.h, share });
}
const tone = q.run('C[PUFF_TONE]');

const doc = {
  format: 1, reference: 'f901589',
  about: 'the weather\'s pictures: rain streak, bolt (yellow, cream), the fog\'s mark, and the six puffs\' share maps (sixteenths), palette numbers of baked/walk-art.json (parity/bake-weather-art.mjs)',
  rain, bolt_yellow, bolt_cream, fog_mark, puff_tone: tone, puffs,
};
writeFileSync(out, JSON.stringify(doc));
const n = (a) => a.pixels.filter((v) => v).length;
console.log(JSON.stringify({ out, rain: [rain.w, rain.h, n(rain)], bolt: [bolt_yellow.w, bolt_yellow.h, n(bolt_yellow), n(bolt_cream)], fog_mark: n(fog_mark), puff_tone: tone, puffs: puffs.map((p) => [p.w, p.h]) }));
