// The page's hash for what the view must pick the way the page does (a stone's body, a mark's mirror and frame shift), built a part at a time as rules/dice.mjs builds it: render may not read rules/, and this is
// all it needs of it. A part is a whole number (its four bytes, lowest first) or a string (its character codes); each ends with the part's mix.
const FNV_START = 2166136261;
const FNV_PRIME = 16777619;
const PART_MIX = 0x5bd1e995;

export function pagehash_start() {
  return FNV_START | 0;
}

export function pagehash_int(h, v) {
  const n = Math.floor(v) | 0;
  for (let k = 0; k < 4; k++) h = Math.imul(h ^ ((n >>> (k * 8)) & 255), FNV_PRIME);
  return Math.imul(h ^ PART_MIX, FNV_PRIME);
}

export function pagehash_str(h, s) {
  for (let j = 0; j < s.length; j++) h = Math.imul(h ^ s.charCodeAt(j), FNV_PRIME);
  return Math.imul(h ^ PART_MIX, FNV_PRIME);
}

export function pagehash_end(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
