// The hashes of a plan (reference gen7/places.mjs:27 `unit`, and the patch's and the wall's own): hash(seed, 'gen7', 'places', X, Y, ...)
// % 100000 over 100000, a double in [0, 1), and the realm's one hash a part at a time.
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';

function places_head(seed, X, Y) {
  return dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'places'), X), Y);
}

function unit_of(h) {
  return (dice_end(h) % 100000) / 100000;
}

// unit(seed, X, Y, 'flip', sx, sy): whether a stamp is mirrored.
export function unit_flip(seed, X, Y, sx, sy) {
  return unit_of(dice_int(dice_int(dice_str(places_head(seed, X, Y), 'flip'), sx), sy));
}

// unit(..., 'wall', x, y): whether a stamp's wall cell 'r' stands.
export function unit_wall(seed, X, Y, x, y) {
  return unit_of(dice_int(dice_int(dice_str(places_head(seed, X, Y), 'wall'), x), y));
}

// unit(..., 'layout', kind): which of a kind's stamps a place takes (kind is the stamp kind's word).
export function unit_layout(seed, X, Y, kind) {
  return unit_of(dice_str(dice_str(places_head(seed, X, Y), 'layout'), kind));
}

// unit(..., 'oh' or 'nook', x, y): a candidate's share of the score (the overhang's, the nook's).
export function unit_cand(seed, X, Y, tag, x, y) {
  return unit_of(dice_int(dice_int(dice_str(places_head(seed, X, Y), tag), x), y));
}

// unit(..., 'heart', n): which of the heart's n candidates is drawn.
export function unit_heart(seed, X, Y, n) {
  return unit_of(dice_int(dice_str(places_head(seed, X, Y), 'heart'), n));
}

// hash(seed, 'gen7', 'wallkind', X, Y, x, y): the kind of a wall prop.
export function hash_wallkind(seed, X, Y, x, y) {
  return dice_end(dice_int(dice_int(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'wallkind'), X), Y), x), y));
}

// hash(seed, 'gen7', 'patch', X, Y, id, a, b) % 10007 over 10007: the lattice of a heart patch's noise (id is the stamp's word).
export function patch_lattice(seed, X, Y, id, a, b) {
  const h = dice_str(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'patch'), X), Y), id);
  return (dice_end(dice_int(dice_int(h, a), b)) % 10007) / 10007;
}
