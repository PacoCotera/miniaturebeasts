// The dice: the realm's one hash (data/dice-hash.mjs, the reference's logic/world.mjs hash), built a part at a time so it has a C twin:
// dice_start, then dice_str / dice_int for each part, then dice_end. A draw is the 32 bits; a share of it is a whole-number test
// against 2^32, never a float. Everything that is seeded in the core reads here, so the same seed and id give the same answer on every
// device. The draw_ functions are the shapes the haunts call, named by the type of each part: i a whole number, s a string, b a string
// held in a buffer.
import { dice_start, dice_str, dice_bytes, dice_int, dice_end } from '../data/dice-hash.mjs';

export { dice_start, dice_str, dice_bytes, dice_int, dice_end };

export function dice_draw_isisi(first, second, third, fourth, fifth) {
  return dice_end(dice_int(dice_str(dice_int(dice_str(dice_int(dice_start(), first), second), third), fourth), fifth));
}
export function dice_draw_isi(first, second, third) {
  return dice_end(dice_int(dice_str(dice_int(dice_start(), first), second), third));
}
export function dice_draw_isis(first, second, third, fourth) {
  return dice_end(dice_str(dice_int(dice_str(dice_int(dice_start(), first), second), third), fourth));
}
export function dice_draw_isii(first, second, third, fourth) {
  return dice_end(dice_int(dice_int(dice_str(dice_int(dice_start(), first), second), third), fourth));
}
export function dice_draw_isiis(first, second, third, fourth, fifth) {
  return dice_end(dice_str(dice_int(dice_int(dice_str(dice_int(dice_start(), first), second), third), fourth), fifth));
}
// Whole number, string, whole number, then a string held in a buffer (b): the draw dice_draw_isis makes for the same characters.
export function dice_draw_isib(first, second, third, buf, length) {
  return dice_end(dice_bytes(dice_int(dice_str(dice_int(dice_start(), first), second), third), buf, length));
}
// Two whole numbers, a string then a whole number: a place's seeded stream is `hash(seed, 'live', cell as text, expedition)`.
export function dice_draw_issi(seed, tag, text, number) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), tag), text), number));
}
// Three whole numbers then a string: the idle wander's chance is `hash(seed, id, acts, 'w')`.
export function dice_draw_iiis(seed, id, number, tag) {
  return dice_end(dice_str(dice_int(dice_int(dice_int(dice_start(), seed), id), number), tag));
}
export function dice_draw_isiii(first, second, third, fourth, fifth) {
  return dice_end(dice_int(dice_int(dice_int(dice_str(dice_int(dice_start(), first), second), third), fourth), fifth));
}

// The index a draw picks from a list of n: floor(draw * n / 2^32), whole numbers all the way (the product fits 53 bits).
export function dice_pick_index(draw, count) {
  return Math.floor((draw * count) / 4294967296);
}

// The reference's makeRng (prototypes/core/base/random.mjs mulberry32), a stream seeded once and drawn from in order: the set-out's draws.
// The stream is one whole number held in a one-entry Uint32Array.
export function dice_stream_new(seed) {
  const st = new Uint32Array(1);
  st[0] = seed;
  return st;
}

// The next draw, 32 bits.
export function dice_stream_next(st) {
  st[0] = (st[0] + 0x6d2b79f5) >>> 0;
  let mixed = st[0];
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return (mixed ^ (mixed >>> 14)) >>> 0;
}

// A whole number below n (the reference's R.int): floor(draw * n / 2^32).
export function dice_stream_below(st, limit) {
  return dice_pick_index(dice_stream_next(st), limit);
}

// The reference's `rng.chance(p)` for a share named as a threshold (data/turn.mjs: ceil(p * 2^32)): 1 when the next draw is below it,
// whole numbers only.
export function dice_stream_chance(st, threshold) {
  return dice_stream_next(st) < threshold ? 1 : 0;
}

// The reference's `rng.pick(list)` of n entries: the index, floor(draw * n / 2^32); n of 0 makes no draw and gives -1 (the caller
// does not ask).
export function dice_stream_pick(st, count) {
  return count > 0 ? dice_stream_below(st, count) : -1;
}

// A draw as a share of one (the reference's R.f): the draw over 2^32, exact in a double.
export function dice_stream_share(st) {
  return dice_stream_next(st) / 4294967296;
}
