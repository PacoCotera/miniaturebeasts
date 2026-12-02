// Bakes the pictures of the stone family's pieces the reference draws in a place, as the page blits them: a field stone (art/stone/, small a and b, and the tall one, plain, charged, warm), the stone's ground shadow,
// the dew cup, the strike mark (read, unread in two frames) with its glass shard, and the tuft. Every one is a signed file of the reference (art/stone, art/props); none is drawn here.
// Each pixel goes on baked/walk-art.json's palette the way parity/bake-hold-art.mjs puts it (an exact colour, else the nearest). (The reference's STONE_DIM, a stone's own storm and night colours, matches no colour of these files, so nothing of it is kept.) dx, dy is where the page keeps the file against the tile's corner (a stone's foot on the tile's
// foot row, a prop's at the file's own corner), and the page lays a mark or a tuft at its own offset in the tile (render/pieces.mjs says them).
// usage: REF_TREE=<tree> node parity/bake-pieces-art.mjs [out.json]
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { plain_page, REF_TREE, PROP_ART } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/pieces-art.json';
const harness = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/tests/page-harness.mjs')).href);
const walk = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/src/data/walk-art.mjs')).href);
const STONE_ART = harness.STONE_ART;
const page = plain_page(1, 29);
const RGB = page.run('RGB');
const ts = page.ctx.__places.ts;
const packed = (c) => (c ? (c[0] << 16) | (c[1] << 8) | c[2] : 0);
const palette = Array.from({ length: 256 }, (_, i) => (i < 48 ? packed(RGB[i]) : i - 48 < ts.palette.length ? ts.palette[i - 48] : 0));
const rgbOf = (i) => [(palette[i] >> 16) & 255, (palette[i] >> 8) & 255, palette[i] & 255];
const exact = new Map(); palette.forEach((c, i) => { if (i && !exact.has(c)) exact.set(c, i); });
const near_cache = new Map();
const nearest_of = (r, g, b) => {
  let best = 1, bd = Infinity;
  for (let i = 1; i < 256; i++) { if (!palette[i]) continue; const c = rgbOf(i), d = 3 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 2 * (c[2] - b) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
};
let off_palette = 0;
const number_of = (k) => {
  if (exact.has(k)) return exact.get(k);
  if (!near_cache.has(k)) near_cache.set(k, nearest_of(k >> 16, (k >> 8) & 255, k & 255));
  off_palette++;
  return near_cache.get(k);
};

function piece(a, dx, dy) {
  const pixels = [];
  for (let i = 0; i < a.width * a.height; i++) {
    if (a.data[i * 4 + 3] < 128) { pixels.push(0); continue; }
    pixels.push(number_of((a.data[i * 4] << 16) | (a.data[i * 4 + 1] << 8) | a.data[i * 4 + 2]));
  }
  return { w: a.width, h: a.height, dx, dy, pixels };
}
// a stone's file as the page keeps it: its foot on the tile's foot row, centred (a 48 px file is wider than the tile, so its dx is negative)
const stone = (name) => { const a = STONE_ART[name + '@48']; return piece(a, (32 - a.width) >> 1, 32 - a.height); };
const prop = (name) => piece(PROP_ART[name], 0, walk.PROP_DY[name] || 0);

const stones = {
  small: { plain: stone('stone-small-plain'), charged: [stone('stone-small-charged-1'), stone('stone-small-charged-2')], warm: [stone('stone-small-warm-1'), stone('stone-small-warm-2')], still: stone('stone-small-warm-still') },
  small_b: { plain: stone('stone-small-b-plain'), warm: [stone('stone-small-b-warm-1'), stone('stone-small-b-warm-2')], still: stone('stone-small-b-warm-still') },
  tall: { plain: stone('stone-tall-plain'), charged: [stone('stone-tall-charged-1'), stone('stone-tall-charged-2')], warm: [stone('stone-tall-warm-1'), stone('stone-tall-warm-2')] },
};
// The shadow is one colour at two strengths (the file's alpha: 170 and 100 of 255), laid over the ground as the canvas lays it; in storm and at night the page fills it with the night green first. Its pixels are the
// strength (1 for the strong, 2 for the weak, 0 nothing), and for each strength and each ground colour (palette number) the table gives the palette number nearest the blend: blend[light][strength - 1][ground].
const SHADOW_DAY = [94, 147, 87], SHADOW_NIGHT = [0x36, 0x60, 0x3a];
const shadow = (() => {
  const a = STONE_ART['stone-shadow@48'];
  const alphas = [...new Set(Array.from({ length: a.width * a.height }, (_, i) => a.data[i * 4 + 3]).filter((al) => al > 0))].sort((p, q) => q - p);
  const pixels = Array.from({ length: a.width * a.height }, (_, i) => (a.data[i * 4 + 3] === 0 ? 0 : alphas.indexOf(a.data[i * 4 + 3]) + 1));
  if (alphas.length !== 2) throw new Error('the shadow has ' + alphas.length + ' strengths, the baker knows two');
  const table = (rgb, al) => Array.from({ length: 256 }, (_, g) => {
    if (!palette[g]) return 0;
    const c = rgbOf(g), m = (u, v) => Math.round((v * al + u * (255 - al)) / 255);
    return nearest_of(m(c[0], rgb[0]), m(c[1], rgb[1]), m(c[2], rgb[2]));
  });
  return { w: a.width, h: a.height, dx: (32 - a.width) >> 1, dy: 32 - a.height, pixels, strengths: alphas, blend: { day: alphas.map((al) => table(SHADOW_DAY, al)), night: alphas.map((al) => table(SHADOW_NIGHT, al)) } };
})();
// the hash of each source file the pictures come from (the files' own SHA256.json lists the stones')
const art_dir = join(REF_TREE, 'prototypes/exploration/art');
const sha = (dir, name) => createHash('sha256').update(readFileSync(join(art_dir, dir, name + '.png'))).digest('hex');
const sources = {};
for (const k of Object.keys(STONE_ART)) if (k.endsWith('@48')) sources['stone/' + k] = sha('stone', k);
for (const k of ['cup-surface-full', 'cup-surface-empty', 'strike-mark-read', 'strike-mark-unread-1', 'strike-mark-unread-2', 'storm-glass-shard', 'find-tuft-1']) sources['props/' + k] = sha('props', k);
const rec = {
  format: 1,
  reference: 'f901589',
  about: 'stones: the small stone (a), the small stone (b, no charged picture: the charged one is a), and the tall one (the heart stone), plain, charged and warm in two frames each, and the warm still (reduced motion); each 48 px file as the page keeps it (dx, dy: its foot on the tile foot row); shadow: the ground shadow under a field stone, its pixels the strength 1 or 2 (alpha 170 or 100) and blend the table of the palette number the ground becomes under each strength, by day and in storm and at night (filled with the night green first); cups: surface full and empty; marks: read, unread 1 and 2, and the glass shard; tuft; pixels are palette numbers of baked/walk-art.json, 0 is nothing',
  sources,
  stones,
  shadow,
  cups: { full: prop('cup-surface-full'), empty: prop('cup-surface-empty') },
  marks: { read: prop('strike-mark-read'), unread: [prop('strike-mark-unread-1'), prop('strike-mark-unread-2')], shard: prop('storm-glass-shard') },
  tuft: prop('find-tuft-1'),
};
writeFileSync(out, JSON.stringify(rec) + '\n');
console.log(JSON.stringify({ out, small: [stones.small.plain.w, stones.small.plain.h, stones.small.plain.dx, stones.small.plain.dy], shadow: [shadow.w, shadow.h, shadow.dx, shadow.dy], cup: [rec.cups.full.w, rec.cups.full.h], mark: [rec.marks.read.w, rec.marks.read.h], shard: [rec.marks.shard.w, rec.marks.shard.h], tuft: [rec.tuft.w, rec.tuft.h], pixels_nearest_colour: off_palette }));
