// Bakes the pictures step 4 draws from the reference page, as the page blits them: the slab (art/props prop-slab, 32 x 32) and the pods, one painted file for each shell, at 1x (in the place) and 2x (in the Case's cradle).
// The art desk's signed files, decoded by the page's own harness; each pixel put on baked/walk-art.json's palette the way parity/bake-art.mjs does (an exact colour, else the nearest). The page lays each piece
// at an offset in its box (dx, dy); those come with the pictures. Nothing is drawn here.
// usage: REF_TREE=<tree> node parity/bake-hold-art.mjs [out.json]
import { writeFileSync } from 'node:fs';
import { plain_page, makePage, PROP_ART } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/hold-art.json';
const page = plain_page(1, 29);
const RGB = page.run('RGB');
const ts = page.ctx.__places.ts;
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
function piece(name) {
  const a = PROP_ART[name], pixels = [];
  for (let i = 0; i < a.width * a.height; i++) {
    if (a.data[i * 4 + 3] < 128) { pixels.push(0); continue; }
    const r = a.data[i * 4], g = a.data[i * 4 + 1], b = a.data[i * 4 + 2], k = (r << 16) | (g << 8) | b;
    if (exact.has(k)) pixels.push(exact.get(k)); else { pixels.push(nearest(r, g, b)); off_palette++; }
  }
  return { w: a.width, h: a.height, pixels };
}
const double = (p) => {
  const pixels = [];
  for (let y = 0; y < p.h * 2; y++) for (let x = 0; x < p.w * 2; x++) pixels.push(p.pixels[(y >> 1) * p.w + (x >> 1)]);
  return { w: p.w * 2, h: p.h * 2, pixels };
};

// where the page puts the piece in its box (index.html stonePut): a pod stands at the foot of a 16 x 20 box, centred; the slab sits at the corner (its foot-row offset, if the page has one)
const SHELLS = ['lime', 'ice', 'sand', 'sprout', 'lavender', 'bone'];   // POD_SHELL's values for meadow, pond, rock, wood, cave, and the default
const slab = { ...piece('prop-slab'), dx: 0, dy: page.run("(typeof PROP_DY !== 'undefined' && PROP_DY['prop-slab']) || 0") };
const pods = SHELLS.map((s) => {
  const one = piece('pod-walk-' + s);
  const dx = (16 - one.w) >> 1;
  const dy = 20 - one.h;
  return { shell: s, one: { ...one, dx, dy }, two: { ...double(one), dx: dx * 2, dy: dy * 2 } };
});
// step 7: the field menu's two icons (End expedition, the Case), as the page's own menuIcon draws them on a canvas that keeps palette numbers; each 28 x 28
function menu_icon(id) {
  const q = makePage({ console: 'silent', canvas: true });
  q.run('newWorld(1);');
  q.run(`menuIcon('${id}', 0, 0)`);
  const px = q.run('Array.from(scr.px())'), w = q.run('scr.width'), pixels = [];
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const v = px[y * w + x]; pixels.push(v >= 1 && v < 48 ? v : 0); }
  return { w: 28, h: 28, dx: 0, dy: 0, pixels };
}
const icons = { send: menu_icon('send'), cargo: menu_icon('cargo'), log: menu_icon('log') };   // step 11b added the Log's
// step 7: the sealed crate's two pictures, the lid's (in the Case) and the little one (the top bar's count of crates), as the page lays them
const crates = { lid: { ...piece('crate-sealed-lid'), dx: 0, dy: 0 }, icon: { ...piece('crate-sealed-icon'), dx: 0, dy: 0 } };
const text = '{\n"format":1,\n"reference":"f901589",\n"about":"slab: the 32 x 32 picture of a pushable slab; pods: one painted picture a shell, in the order lime (meadow), ice (pond), sand (rock), sprout (wood), lavender (cave), bone, each at 1x as it lies in a place and 2x as it rests in the Case; pixels are palette numbers of baked/walk-art.json, 0 is nothing; dx, dy is where the page lays the piece in its box",\n'
  + '"slab":' + JSON.stringify(slab) + ',\n"pods":[\n' + pods.map((q) => JSON.stringify(q)).join(',\n') + '\n],\n"crates":' + JSON.stringify(crates) + ',\n"icons":' + JSON.stringify(icons) + '\n}\n';
writeFileSync(out, text);
console.log(JSON.stringify({ out, slab: [slab.w, slab.h, slab.dx, slab.dy], pods: pods.map((q) => [q.shell, q.one.w, q.one.h, q.one.dx, q.one.dy]), pixels_nearest_colour: off_palette }));
