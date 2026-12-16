// Bakes the sign her prints are drawn as on a place's tile (internal issue 210): the reference's PAWS (index.html f901589 :6293, two paws,
// earth brown
// paws, 16 x 15, each the page's ICON.paw at :4673) and its two fades (PAWS_AGED :6298: older loses every fourth pixel, faint every other
// one), saved as source pictures in assets/pieces/.
// usage: node tools/bake-paws.mjs        writes the sources pieces/paws_0, _1 and _2 (0 fresh, 1 older, 2 faint) and their manifest rows
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sources_write } from './art-source.mjs';

const PAWS_W = 16;
const PAWS_H = 15;
const PAW_W = 9;
const PAW_H = 9;
const EARTH = [0x66, 0x43, 0x30];   // the track's ink, earth brown #664330 (art director's pick, 2026-12-16); walk palette entry 104
const FRESH = 0;
const OLDER = 1;
const FAINT = 2;

// The page's PB.ell: a filled ellipse tested at the pixel centres.
function paw_ellipse(paw, cx, cy, rx, ry) {
  const reach = Math.max(rx, ry) + 1;
  for (let y = Math.floor(cy - reach); y <= Math.ceil(cy + reach); y++) {
    for (let x = Math.floor(cx - reach); x <= Math.ceil(cx + reach); x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      if (nx * nx + ny * ny <= 1 && x >= 0 && y >= 0 && x < PAW_W && y < PAW_H) paw[y * PAW_W + x] = 1;
    }
  }
}

function paw_rect(paw, left, top, width, height) {
  for (let y = top; y < top + height; y++) for (let x = left; x < left + width; x++) paw[y * PAW_W + x] = 1;
}

// ICON.paw: the pad and four toes, 9 x 9, 1 where a pixel is set.
function paw_make() {
  const paw = new Uint8Array(PAW_W * PAW_H);
  paw_ellipse(paw, 4.5, 6.5, 3.2, 2.5);
  paw_rect(paw, 0, 2, 2, 2);
  paw_rect(paw, 3, 0, 1, 2);
  paw_rect(paw, 5, 0, 1, 2);
  paw_rect(paw, 7, 2, 2, 2);
  return paw;
}

// PAWS: one paw at (0, 6) and one at (7, 0), the second drawn over the first.
function paws_make() {
  const paw = paw_make();
  const set = new Uint8Array(PAWS_W * PAWS_H);
  for (const [left, top] of [[0, 6], [7, 0]]) {
    for (let y = 0; y < PAW_H; y++) for (let x = 0; x < PAW_W; x++) if (paw[y * PAW_W + x] === 1) set[(top + y) * PAWS_W + left + x] = 1;
  }
  return set;
}

function fades(age, x, y) {
  if (age === FAINT) return (x + y) % 2 === 0;
  return age === OLDER && x % 2 === 0 && y % 2 === 0;
}

function paws_picture(set, age) {
  const data = Buffer.alloc(PAWS_W * PAWS_H * 4);
  for (let y = 0; y < PAWS_H; y++) {
    for (let x = 0; x < PAWS_W; x++) {
      if (set[y * PAWS_W + x] === 0 || fades(age, x, y)) continue;
      const at = (y * PAWS_W + x) * 4;
      data[at] = EARTH[0];
      data[at + 1] = EARTH[1];
      data[at + 2] = EARTH[2];
      data[at + 3] = 255;
    }
  }
  return { width: PAWS_W, height: PAWS_H, data };
}

// The art director's signs of 2026-12-16 (ledger ids), one per age.
const SIGN = ['f0852b983b', 'b8ce2e020d', 'b5e54941ae'];
const AGE_SAID = ['fresh', 'older (every fourth pixel gone, :6298)', 'faint (every other pixel gone, :6298)'];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const set = paws_make();
const made = [FRESH, OLDER, FAINT].map((age) => ({
  row: {
    name: `pieces/paws_${age}`, origin: 'rewrite', path: 'tools/bake-paws.mjs', made: 'taken from the reference\'s drawing',
    by: `tools/bake-paws.mjs: the page's PAWS (two ICON.paw, 16 x 15, in earth brown #664330, index.html f901589 :6293), ${AGE_SAID[age]}`,
    desk: 'art', sign: SIGN[age], licence: 'ours',
  },
  picture: paws_picture(set, age),
}));
sources_write(root, 'pieces', made);
