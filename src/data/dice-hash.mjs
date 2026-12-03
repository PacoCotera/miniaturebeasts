// The one hash of the game, built a part at a time so it has a C twin: dice_start, then dice_str / dice_int / dice_bytes for each part,
// then dice_end. It is the reference's logic/world.mjs hash and the page's own for what the view picks the way the page does (a stone's
// body, a mark's mirror and frame shift). It lives in data/ so that rules/dice.mjs (the draws) and render/ (which may not read rules/) both
// read the one copy.

const FNV_START = 2166136261;
const FNV_PRIME = 16777619;
const PART_MIX = 0x5bd1e995;

export function dice_start() {
  return FNV_START | 0;
}

function dice_part_end(h) {
  h ^= PART_MIX;
  return Math.imul(h, FNV_PRIME);
}

// A string part: each character's code, then the part's mix.
export function dice_str(h, s) {
  for (let j = 0; j < s.length; j++) {
    h ^= s.charCodeAt(j);
    h = Math.imul(h, FNV_PRIME);
  }
  return dice_part_end(h);
}

// The same part for a string held in a fixed buffer of character codes (the first n of buf), so a tag with a number in it needs no string
// made per call.
export function dice_bytes(h, buf, n) {
  for (let j = 0; j < n; j++) {
    h ^= buf[j];
    h = Math.imul(h, FNV_PRIME);
  }
  return dice_part_end(h);
}

// A whole-number part: its four bytes, lowest first, then the part's mix.
export function dice_int(h, v) {
  const n = Math.floor(v) | 0;
  for (let k = 0; k < 4; k++) {
    h ^= (n >>> (k * 8)) & 255;
    h = Math.imul(h, FNV_PRIME);
  }
  h ^= PART_MIX;
  return Math.imul(h, FNV_PRIME);
}

// The final mix; the draw as 32 unsigned bits.
export function dice_end(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
