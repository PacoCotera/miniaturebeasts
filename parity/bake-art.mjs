// Bakes what the walk draws that the tile set does not hold, from the reference page: the full 256-colour palette (the page's core colours 1..47 and the tile set's own from 48,
// which the set's sprites use both of) and the explorer's nine frames (stand and step per view, then the three creeps), the art desk's signed files, each colour put on that palette.
// The pawn's own colours that the palette lacks go to the palette numbers nothing else uses, so the pawn is the signed file's exactly; the bush and fruit still take the nearest colour.
// usage: node parity/bake-art.mjs <seed> <out.json>      (the palette is the page's, so it needs a page; the seed only makes one)
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { COLOUR_AMBER } from '../src/data/walk.mjs';
import { plain_page, PROP_ART } from './ref-plain.mjs';

const out = process.argv[3] || 'baked/walk-art.json';
const page = plain_page(Number(process.argv[2] || 1), 29);
const RGB = page.run('RGB');
const ts = page.ctx.__places.ts;

// The page's own rule (places/src/page.mjs BakedView): core colours 0..47 from the page, the set's from 48.
const packed = (c) => (c ? (c[0] << 16) | (c[1] << 8) | c[2] : 0);
const palette = Array.from({ length: 256 }, (_, i) => (i < 48 ? packed(RGB[i]) : i - 48 < ts.palette.length ? ts.palette[i - 48] : 0));
const rgbOf = (i) => [(palette[i] >> 16) & 255, (palette[i] >> 8) & 255, palette[i] & 255];

// Marks the palette numbers a tile set's sprite holds, in every frame: its rows are records [skip, n, n numbers] ended by [0, 0].
function sprite_mark(used, rle, s) {
  for (const offset of s.frames48) {
    let p = offset;
    for (let row = 0; row < s.h48; row++) {
      for (;;) {
        const skip = rle[p++], n = rle[p++];
        if (skip === 0 && n === 0) break;
        for (let k = 0; k < n; k++) used[rle[p + k]] = 1;
        p += n;
      }
    }
  }
}

// The palette numbers no baked place can put on the view: not in any frame of a tile or sprite its ground, decals, props and crowns use, not the amber of the marks round the faced tile, and not
// where a light table sends such a number. Those are free for the pawn's own colours, which the 256 do not hold exactly. Baking another place can use one: run this again after it.
function free_slots() {
  const tiles = new URL('../baked/tiles/', import.meta.url);
  const set = JSON.parse(readFileSync(new URL('ninja-test.json', tiles), 'utf8'));
  const atlas = readFileSync(new URL('ninja-test.atlas48.bin', tiles));
  const sprite_atlas = readFileSync(new URL('ninja-test.sprites48.bin', tiles));
  const used = new Uint8Array(256);
  used[COLOUR_AMBER] = 1;
  const kinds = new Set();
  const places = new URL('../baked/places/', import.meta.url);
  for (const f of readdirSync(places)) {
    const place = JSON.parse(readFileSync(new URL(f, places), 'utf8')).place;
    for (const layer of place.ground) for (const id of layer.tiles) if (id !== 0xffff) for (const fr of set.tiles[id].frames) for (let i = 0; i < 2304; i++) used[atlas[fr * 2304 + i]] = 1;
    for (const d of place.decals) kinds.add(d.kind);
    for (const p of place.props) { kinds.add(p.kind); if (set.sprites[p.kind].canopy >= 0) kinds.add(set.sprites[p.kind].canopy); }
    for (const c of place.canopy) kinds.add(c.kind);
  }
  for (const k of kinds) sprite_mark(used, sprite_atlas, set.sprites[k]);
  const drawn = used.slice();
  for (const t of set.lightTables) { const map = t.map || t; for (let i = 0; i < 256; i++) if (drawn[i] && map[i] !== undefined) used[map[i]] = 1; }
  const free = [];
  for (let i = 1; i < 256; i++) if (!used[i]) free.push(i);
  return free;
}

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
// The pawn's names, in the order the rewrite numbers its frames: stand and step down, left, up; then the creep (the reference draws it after a tapped step) down, left, up.
const PAWN_NAMES = ['down-0', 'down-1', 'left-0', 'left-1', 'up-0', 'up-1', 'creep-down', 'creep-left', 'creep-up'];
// Gives each colour of the pawn's files that the palette lacks a free number, brightest first so the order never depends on the file order.
function pawn_colours_place() {
  const missing = new Set();
  for (const n of PAWN_NAMES) {
    const a = PROP_ART['pawn-' + n];
    for (let i = 0; i < 32 * 32; i++) {
      if (a.data[i * 4 + 3] < 128) continue;
      const k = (a.data[i * 4] << 16) | (a.data[i * 4 + 1] << 8) | a.data[i * 4 + 2];
      if (!exact.has(k)) missing.add(k);
    }
  }
  const free = free_slots().reverse();   // from the top: the page's core colours (the low numbers) stay as they were
  if (missing.size > free.length) throw new Error('the pawn has ' + missing.size + ' colours the palette lacks and only ' + free.length + ' numbers are free');
  [...missing].sort((a, b) => b - a).forEach((k, i) => { palette[free[i]] = k; exact.set(k, free[i]); });
  return { free: free.length, placed: missing.size };
}
const placed = pawn_colours_place();
const frames = PAWN_NAMES.map((n) => piece('pawn-' + n, 32, 32));
const pawn_off_palette = off_palette;
// the bush, plain and mirrored, full and bare; which bush ids stand mirrored is the page's own hash of the id (bushArt)
const bush = { w: 25, h: 18, full: piece('bush-full', 25, 18), bare: piece('bush-bare', 25, 18), full_m: piece('bush-full-m', 25, 18), bare_m: piece('bush-bare-m', 25, 18) };
const mirror = Array.from({ length: 10 }, (_, n) => page.run(`hash('bush', 'b${n}') % 2`));
const fruit = { w: 12, h: 12, pixels: piece('prop-fruit', 12, 12) };
const text = '{\n"format":1,\n"reference":"f901589",\n"about":"palette: 256 colours as 0xRRGGBB (index 0 unused: nothing); pawn: nine 32 x 32 frames of palette numbers, down, left and up each standing and stepping, then the creep down, left and up (frames 6, 7, 8); right is left turned round; the pawn is the signed files exactly; bush: 25 x 18, full and bare, plain and mirrored (bush_mirror[n] is 1 where the bush of id b<n> stands mirrored); fruit: the 12 x 12 fruit carried over the pawn",\n'
  + '"palette":' + JSON.stringify(palette) + ',\n"pawn":{"w":32,"h":32,"frames":[\n' + frames.map((f) => JSON.stringify(f)).join(',\n') + '\n]},\n'
  + '"bush":' + JSON.stringify(bush) + ',\n"bush_mirror":' + JSON.stringify(mirror) + ',\n"fruit":' + JSON.stringify(fruit) + '\n}\n';
writeFileSync(out, text);
console.log(JSON.stringify({ out, colours: palette.filter(Boolean).length, pawn_pixels_nearest_colour: pawn_off_palette, bush_and_fruit_pixels_nearest_colour: off_palette - pawn_off_palette, pawn_colours_given_a_free_number: placed, bush_mirror: mirror }));
