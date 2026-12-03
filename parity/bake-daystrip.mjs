// Bakes the day strip of the top bar (the reference's drawDayBar) as pictures: the frame with its glass and the notches of the marker, the overlay (the glass's fading ends, the light along the top, the centre tick),
// and one strip a part of day: a looping strip three days long (one pixel to three light) with the current part's plate and its signed picture, the other five pictures through the page's night table, and the
// part borders' ticks. The signed pictures (art/day-dial/frames/day-<part>.png, 14 x 14) are placed as the files came; the frame, plate and ticks are the reference's colours and sizes.
// usage: node parity/bake-daystrip.mjs <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plain_page, makePage, REF_TREE } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/day-strip.json';
const { decodePNG } = await import(pathToFileURL(REF_TREE + '/prototypes/ui/png.mjs').href);
const page = plain_page(1, 29);
const rgb_of = (name) => page.run(`RGB[C.${name}]`);
// The reference dims the five other pictures once, when its page loads (loadDayArt), while its palette holds only the 51 core colours; a place's own colours join the table later. The night table
// is rebuilt over the core colours here the same way, so a picture's dim colours are the reference's (over the whole table they come out greener).
const boot = makePage({ console: 'silent' });
boot.run('RGB.length = CORE_N; buildNight();');
const COL = Object.fromEntries(['stone', 'ink', 'night', 'slate', 'cream', 'mist'].map((n) => [n, rgb_of(n)]));
const PARTS = [['dawn', 50], ['morning', 150], ['midday', 150], ['afternoon', 150], ['dusk', 50], ['night', 50]];
const LIGHT = 600;
const LAPS = 3;
const W = 64;           // the glass
const STRIP_W = LAPS * 200;   // one pixel to three light
const STRIP_H = 15;     // the glass's rows

const art = {};
const dim = {};
for (const [name] of PARTS) {
  const png = decodePNG(readFileSync(REF_TREE + '/art/day-dial/frames/day-' + name + '.png'));
  if (png.width !== 14 || png.height !== 14) throw new Error('day art ' + name + ' is not 14 x 14');
  art[name] = png;
  const list = [];
  for (let i = 0; i < 196; i++) list.push([png.data[i * 4], png.data[i * 4 + 1], png.data[i * 4 + 2]]);
  const mapped = boot.run(`JSON.stringify(${JSON.stringify(list)}.map(([r, g, b]) => { const k = nearestPal(r, g, b), q = RGB[NIGHT[k] != null ? NIGHT[k] : k]; return q; }))`);
  dim[name] = JSON.parse(mapped);
}

// A picture of colours: rgba bytes, transparent where nothing is set.
function canvas(w, h) { return { w, h, rgba: new Uint8Array(w * h * 4) }; }
function dot(cv, x, y, c) {
  if (x < 0 || y < 0 || x >= cv.w || y >= cv.h) return;
  const o = (y * cv.w + x) * 4;
  cv.rgba[o] = c[0]; cv.rgba[o + 1] = c[1]; cv.rgba[o + 2] = c[2]; cv.rgba[o + 3] = 255;
}
function rect(cv, x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(cv, x + i, y + j, c); }

// The frame: 66 x 21 (the window reads 66 x 21 with the notches), the glass inside it. Rows: y0 - 2 is row 0.
function frame_make() {
  const cv = canvas(66, 21);
  const cx = 33;
  rect(cv, cx - 1, 0, 3, 1, COL.cream); dot(cv, cx, 1, COL.cream);
  rect(cv, 0, 2, 66, 17, COL.stone);
  rect(cv, 1, 3, W, 15, COL.ink);
  dot(cv, cx, 19, COL.cream); rect(cv, cx - 1, 20, 3, 1, COL.cream);
  return cv;
}

// The overlay: the glass ends fade into the ink, the light along the top inside edge, the fixed centre tick.
function overlay_make() {
  const cv = canvas(66, 21);
  const ix = 1;
  for (let r = 1; r < 16; r++) {
    dot(cv, ix, r + 2, COL.ink); dot(cv, ix + W - 1, r + 2, COL.ink);
    if ((r + 1) % 2 === 0) { dot(cv, ix + 1, r + 2, COL.ink); dot(cv, ix + W - 2, r + 2, COL.ink); }
    if (r % 4 === 0) { dot(cv, ix + 2, r + 2, COL.ink); dot(cv, ix + W - 3, r + 2, COL.ink); }
  }
  rect(cv, ix, 3, W, 1, COL.mist); dot(cv, ix, 3, COL.ink); dot(cv, ix + W - 1, 3, COL.ink);
  rect(cv, 33, 2, 1, 2, COL.cream); dot(cv, 33, 18, COL.cream);
  return cv;
}

// The strip with `cur` the current part and `light` the light spent beyond a whole pixel (0 to 2): the reference's px rounds from the exact light, so each edge is round((a - light) / 3). Rows: the glass's rows 0 to 14 (the reference's y0 + 1 to y0 + 15); its drawing starts at row 1 (y0 + 2).
function strip_make(cur, light) {
  const cv = canvas(STRIP_W, STRIP_H);
  const px = (a) => Math.round((a - light) / 3);
  for (let lap = 0; lap < LAPS; lap++) {
    let at = 0;
    for (const [name, len] of PARTS) {
      const a0 = at + lap * LIGHT;
      const a1 = a0 + len;
      const c = px((a0 + a1) / 2);
      const bx = px(a0);
      if (name === cur) rect(cv, bx + 1, 1, px(a1) - bx - 1, 14, COL.night);
      rect(cv, bx, 1, 1, 2, COL.slate); rect(cv, bx, 13, 1, 2, COL.slate);
      for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
        const i = y * 14 + x;
        if (name === cur) { if (art[name].data[i * 4 + 3] > 0) dot(cv, c - 7 + x, 1 + y, [art[name].data[i * 4], art[name].data[i * 4 + 1], art[name].data[i * 4 + 2]]); }
        else if (art[name].data[i * 4 + 3] > 0) dot(cv, c - 7 + x, 1 + y, dim[name][i]);
      }
      at += len;
    }
  }
  return cv;
}

// A picture as the reference's own colours: the list of colours (0xRRGGBB) and a number a pixel, 0 for transparent (colour 0 of the list is unused).
function pack(cv) {
  const colours = [0];
  const index = new Map();
  const px = [];
  for (let i = 0; i < cv.w * cv.h; i++) {
    if (cv.rgba[i * 4 + 3] === 0) { px.push(0); continue; }
    const k = (cv.rgba[i * 4] << 16) | (cv.rgba[i * 4 + 1] << 8) | cv.rgba[i * 4 + 2];
    if (!index.has(k)) { index.set(k, colours.length); colours.push(k); }
    px.push(index.get(k));
  }
  return { w: cv.w, h: cv.h, colours, px };
}

const doc = {
  format: 1, reference: 'f901589',
  about: 'the day strip: frame (66 x 21 with the marker notches), overlay (the glass ends fading into the ink, the top light, the centre tick), and for each part of day and each of the three light a pixel covers (the light spent mod 3, as the reference rounds the edges from the exact light) the strip of three loops (600 x 15, one pixel to three light) with that part current. colour 0 of a picture is transparent',
  parts: PARTS.map((p) => p[0]), glass_w: W, strip_w: STRIP_W, strip_h: STRIP_H,
  frame: pack(frame_make()), overlay: pack(overlay_make()), strips: PARTS.flatMap(([name]) => [0, 1, 2].map((light) => pack(strip_make(name, light)))),
};
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, bytes: JSON.stringify(doc).length, colours: doc.strips.map((s) => s.colours.length) }));
