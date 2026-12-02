// The dice: the realm's one hash (the reference's logic/world.mjs hash), built a part at a time so it has a C twin: dice_start, then dice_str / dice_int for each part, then dice_end.
// A draw is the 32 bits; a share of it is a whole-number test against 2^32, never a float. Everything that is seeded in the core reads here, so the same seed and id give the same answer on every device.
// The draw_ functions are the shapes the haunts call, named by the type of each part: i a whole number, s a string, b a string held in a buffer.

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

// The same part for a string held in a fixed buffer of character codes (the first n of buf), so a tag with a number in it needs no string made per call.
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

export function dice_draw_isisi(a, b, c, d, e) {
  return dice_end(dice_int(dice_str(dice_int(dice_str(dice_int(dice_start(), a), b), c), d), e));
}
export function dice_draw_isi(a, b, c) {
  return dice_end(dice_int(dice_str(dice_int(dice_start(), a), b), c));
}
export function dice_draw_isis(a, b, c, d) {
  return dice_end(dice_str(dice_int(dice_str(dice_int(dice_start(), a), b), c), d));
}
export function dice_draw_isii(a, b, c, d) {
  return dice_end(dice_int(dice_int(dice_str(dice_int(dice_start(), a), b), c), d));
}
export function dice_draw_isiis(a, b, c, d, e) {
  return dice_end(dice_str(dice_int(dice_int(dice_str(dice_int(dice_start(), a), b), c), d), e));
}
// Whole number, string, whole number, then a string held in a buffer (b): the draw dice_draw_isis makes for the same characters.
export function dice_draw_isib(a, b, c, buf, n) {
  return dice_end(dice_bytes(dice_int(dice_str(dice_int(dice_start(), a), b), c), buf, n));
}
export function dice_draw_isiii(a, b, c, d, e) {
  return dice_end(dice_int(dice_int(dice_int(dice_str(dice_int(dice_start(), a), b), c), d), e));
}

// The index a draw picks from a list of n: floor(draw * n / 2^32), whole numbers all the way (the product fits 53 bits).
export function dice_pick_index(draw, n) {
  return Math.floor((draw * n) / 4294967296);
}

// The reference's makeRng (prototypes/core/base/random.mjs mulberry32), a stream seeded once and drawn from in order: the set-out's draws. The stream is one whole number held in a one-entry Uint32Array.
export function dice_stream_new(seed) {
  const st = new Uint32Array(1);
  st[0] = seed;
  return st;
}

// The next draw, 32 bits.
export function dice_stream_next(st) {
  st[0] = (st[0] + 0x6d2b79f5) >>> 0;
  let t = st[0];
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

// A whole number below n (the reference's R.int): floor(draw * n / 2^32).
export function dice_stream_below(st, n) {
  return dice_pick_index(dice_stream_next(st), n);
}

// The reference's `rng.chance(p)` for a share named as a threshold (data/turn.mjs: ceil(p * 2^32)): 1 when the next draw is below it, whole numbers only.
export function dice_stream_chance(st, threshold) {
  return dice_stream_next(st) < threshold ? 1 : 0;
}

// The reference's `rng.pick(list)` of n entries: the index, floor(draw * n / 2^32); n of 0 makes no draw and gives -1 (the caller does not ask).
export function dice_stream_pick(st, n) {
  return n > 0 ? dice_stream_below(st, n) : -1;
}

// A draw as a share of one (the reference's R.f): the draw over 2^32, exact in a double.
export function dice_stream_share(st) {
  return dice_stream_next(st) / 4294967296;
}
