// The region's hashes (gen7/region.mjs: hashHead, hashTail, firstDraw, portOffset, portAt, edgeOfStep). The realm's one hash is
// rules/dice.mjs; a stream is makeRng(hash(s0, tag)).
import { dice_start, dice_int, dice_str, dice_end, dice_stream_new } from '../rules/dice.mjs';
import { MW, MH, RW } from './realm-k.mjs';
import { CW as CW_PORT, CH as CH_PORT } from './levels-k.mjs';

// hash(seed, 'gen7', 'piece', ax, ay, t) or, with a piece attempt pt, hash(seed, 'gen7', 'piece', ax, ay, t, pt).
export function hash_piece(seed, ax, ay, t, pt) {
  let h = dice_int(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'piece'), ax), ay), t);
  if (pt !== 0) h = dice_int(h, pt);
  return dice_end(h);
}

// hash(s0, tag): the seed of the stream of one tag.
export function hash_tag(s0, tag) {
  return dice_end(dice_str(dice_int(dice_start(), s0), tag));
}

// makeRng(hash(s0, tag)) in the stream record st (one Uint32Array of one).
export function rng_set(st, s0, tag) {
  st[0] = hash_tag(s0, tag);
}

export function rng_new() {
  return dice_stream_new(0);
}

// hash(s0, tag, n)
export function hash_tag_int(s0, tag, n) {
  return dice_end(dice_int(dice_str(dice_int(dice_start(), s0), tag), n));
}

// hashHead([a, tag]): the hash with two parts folded, not finished; hashHead([seed, 'gen7', tag, ax, ay]) with five.
export function head_tag(a, tag) {
  return dice_str(dice_int(dice_start(), a), tag);
}

export function head_road(seed, tag, ax, ay) {
  return dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), tag), ax), ay);
}

// hashTail(h, v): one number appended and finished.
export function hash_tail(h, v) {
  return dice_end(dice_int(h, v));
}

// mulberry32's first draw of the seed a, as a share of one.
export function first_draw(a) {
  let s = a | 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// portAt(seed, X, Y, south): where a trail or a stair crosses the edge starting at the world cell (X, Y), in tiles from the edge's start.
export function port_at(seed, X, Y, south) {
  const len = south ? CW_PORT : CH_PORT;
  const n = 2 * (Y * RW + X) + (south ? 1 : 0);
  return 6 + (dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'port'), n)) % (len - 12));
}

// portOffset(seed, ax, ay, e): the same by a region edge index e (2c east, 2c + 1 south).
export function port_offset(seed, ax, ay, e) {
  const c = e >> 1;
  return port_at(seed, ax * MW + (c % MW), ay * MH +((c / MW) | 0), e & 1);
}

// edgeOfStep(a, b): the region edge index between two neighbouring cells.
export function edge_of_step(a, b) {
  const d = b - a;
  return d === 1 ? 2 * a : d === -1 ? 2 * b : d === MW ? 2 * a + 1 : 2 * b + 1;
}
